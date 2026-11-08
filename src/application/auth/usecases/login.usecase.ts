import { LoginDto } from "../../../application/auth/dtos/login.dto.js";
import { randomUUID } from "crypto";
import ITransactionManager from "../../../shared/interfaces/itransaction.manager.js";
import IUserApplicationService from "../../../domains/user/Interfaces/iuser.application.service.js";
import IBcryptService from "../../../domains/user/Interfaces/ibcrypt.service.js";
import ITokenService from "../../../domains/user/Interfaces/itoken.service.js";
import ITokenManagementApplicationService from "../../../domains/user/Interfaces/itoken.management.application.service.js";
import IEmailVerificationApplicationService from "../../../domains/user/Interfaces/iemail.verification.application.service.js";
import ISessionService from "../../../domains/user/Interfaces/isession.service.js";
import User from "../../../domains/user/entities/user.entity.js";
import ErrorFactory from "../../../shared/errors/error.factory.js";
import AppError from "../../../shared/errors/app.error.js";
import { logger } from "../../../infrastructure/logger/winston.index.js";

class LoginUseCase {
  constructor(
    private transactionManager: ITransactionManager,
    private userApplicationService: IUserApplicationService,
    private bcryptService: IBcryptService,
    private tokenService: ITokenService,
    private tokenManagementApplicationService: ITokenManagementApplicationService,
    private emailVerificationApplicationService: IEmailVerificationApplicationService,
    private sessionService: ISessionService,
    private readonly refreshTokenExpireTime: number,
    private readonly wrongPasswordLockedTime: number,
  ) {}

  async execute(dto: LoginDto, deviceId: string) {
    const { identifier, password, code } = dto;

    let pendingError: AppError | null = null;

    let authenticatedUser: User | null = null;

    await this.transactionManager.runInTransaction(async (client) => {
      const user = await this.userApplicationService.findByIdentifier(
        identifier,
        client,
      );

      if (!user) {
        throw AppError.unauthorized("INVALID_CREDENTIALS");
      }

      if (!user.isEmailVerified && !code) {
        throw AppError.forbidden("EMAIL_NOT_VERIFIED");
      }

      if (user.wrongPasswordUntil && user.wrongPasswordUntil > new Date()) {
        const remainingSeconds = Math.floor(
          (user.wrongPasswordUntil.getTime() - Date.now()) / 1000,
        );

        const remainingMinutes = Math.ceil(remainingSeconds / 60);

        throw ErrorFactory.accountLocked(remainingMinutes);
      }

      const passwordIsMatch = await this.bcryptService.compare(
        password,
        user.passwordHash,
      );

      if (!passwordIsMatch) {
        const tryCounter =
          await this.userApplicationService.incrementWrongPasswordNumber(
            user.id,
            client,
          );

        if (tryCounter < 3) {
          pendingError = ErrorFactory.invalidCredentials(3 - tryCounter);
          return;
        }

        await this.userApplicationService.resetWrongPasswordNumber(
          user.id,
          client,
        );

        await this.userApplicationService.setWrongPasswordUntil(
          user.id,
          new Date(Date.now() + this.wrongPasswordLockedTime * 1000),
          client,
        );

        pendingError = ErrorFactory.accountLocked(
          Math.ceil(this.wrongPasswordLockedTime / 60),
        );
        return;
      }

      authenticatedUser = user;
    });

    if (pendingError) {
      throw pendingError;
    }

    const result = await this.transactionManager.runInTransaction(
      async (client) => {
        if (!authenticatedUser) {
          throw AppError.internal("INTERNAL_ERROR");
        }

        const freshUser = await this.userApplicationService.findByIdentifier(
          identifier,
          client,
        );

        if (!freshUser) {
          throw AppError.unauthorized("INVALID_CREDENTIALS");
        }

        if (freshUser.passwordHash !== authenticatedUser.passwordHash) {
          throw AppError.unauthorized("INVALID_CREDENTIALS");
        }

        if (
          freshUser.wrongPasswordUntil &&
          freshUser.wrongPasswordUntil > new Date()
        ) {
          const remainingSeconds = Math.floor(
            (freshUser.wrongPasswordUntil.getTime() - Date.now()) / 1000,
          );

          const remainingMinutes = Math.ceil(remainingSeconds / 60);

          throw ErrorFactory.accountLocked(remainingMinutes);
        }

        const existingToken =
          await this.tokenManagementApplicationService.findTokenByDeviceIdAndUserId(
            freshUser.id,
            deviceId,
            client,
          );

        if (existingToken) {
          await this.tokenManagementApplicationService.revokeByDeviceId(
            freshUser.id,
            deviceId,
            client,
          );
        }

        await this.userApplicationService.resetWrongPasswordNumber(
          freshUser.id,
          client,
        );

        if (!freshUser.isEmailVerified && code) {
          const emailVerification =
            await this.emailVerificationApplicationService.findByUserId(
              freshUser.id,
              client,
            );

          if (!emailVerification) {
            throw AppError.badRequest("INVALID_VERIFICATION_CODE");
          }

          if (emailVerification.expiresAt <= new Date()) {
            throw AppError.badRequest("INVALID_VERIFICATION_CODE");
          }

          const codeIsMatch = await this.bcryptService.compare(
            code,
            emailVerification.hashedCode,
          );

          if (!codeIsMatch) {
            throw AppError.badRequest("INVALID_VERIFICATION_CODE");
          }

          await this.userApplicationService.updateEmailVerified(
            freshUser.id,
            true,
            client,
          );

          await this.emailVerificationApplicationService.delete(
            freshUser.id,
            client,
          );
        }

        if (!deviceId) {
          deviceId = randomUUID();
        }

        const version = freshUser.tokenVersion;

        const accessType = freshUser.isProfileCompleted ? "full" : "limited";

        const tokens = await this.tokenService.generateTokenPair(
          freshUser.id,
          deviceId,
          freshUser.role,
          accessType,
        );

        await this.tokenManagementApplicationService.saveToken(
          tokens.hashedRefreshToken,
          freshUser.id,
          deviceId,
          client,
        );

        return {
          freshUser,
          deviceId,
          version,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        };
      },
    );

    try {
      await this.sessionService.setSession(
        result.freshUser.id,
        result.deviceId,
        {
          status: "active",
          version: result.version,
        },
        this.refreshTokenExpireTime,
      );

      await this.sessionService.setVersion(
        result.freshUser.id,
        result.version,
        this.refreshTokenExpireTime,
      );
    } catch (error) {
      logger.error("Redis sync failed after login:", error);
    }

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }
}

export default LoginUseCase;
