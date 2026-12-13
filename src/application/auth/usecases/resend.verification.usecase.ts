import { IdentifierDto } from "../../../application/auth/dtos/resend.verification.dto.js";
import ITransactionManager from "../../../shared/Interfaces/itransaction.manager.js";
import IUserApplicationService from "../../../domains/user/Interfaces/iuser.application.service.js";
import IBcryptService from "../../../domains/user/Interfaces/ibcrypt.service.js";
import IEmailOrchestrationService from "../../../domains/user/Interfaces/iemail.orchestration.service.js";
import IEmailVerificationApplicationService from "../../../domains/user/Interfaces/iemail.verification.application.service.js";
import EmailVerification from "../../../domains/user/entities/email.verification.entity.js";
import AppError from "../../../shared/errors/app.error.js";

class ResendVerificationUseCase {
  constructor(
    private transactionManager: ITransactionManager,
    private userApplicationService: IUserApplicationService,
    private bcryptService: IBcryptService,
    private emailOrchestrationService: IEmailOrchestrationService,
    private emailVerificationApplicationService: IEmailVerificationApplicationService,
    private readonly expireTimeMs: number,
  ) {}

  async execute(dto: IdentifierDto) {
    const result = await this.transactionManager.runInTransaction(
      async (client) => {
        const user = await this.userApplicationService.findByIdentifier(
          dto.identifier,
          client,
        );

        if (!user) {
          return { user: null, code: null };
        }

        if (user.isEmailVerified) {
          return { user: null, code: null };
        }

        const existEmail =
          await this.emailVerificationApplicationService.findByUserId(
            user.id,
            client,
          );

        if (existEmail) {
          const timeSinceCreation = Date.now() - existEmail.createdAt.getTime();

          if (timeSinceCreation < this.expireTimeMs) {
            throw AppError.fromCode("TOO_MANY_REQUESTS");
          }

          await this.emailVerificationApplicationService.delete(
            user.id,
            client,
          );
        }

        const newCode =
          this.emailOrchestrationService.generateVerificationCode();

        const hashedNewCode = await this.bcryptService.hash(newCode);

        const emailVerification = EmailVerification.createNew(
          user.id,
          hashedNewCode,
          new Date(Date.now() + this.expireTimeMs),
        );

        await this.emailVerificationApplicationService.save(
          emailVerification,
          client,
        );

        return {
          user,
          code: newCode,
        };
      },
    );

    if (!result.user || !result.code) {
      return { warning: undefined };
    }
    const warning =
      await this.emailOrchestrationService.sendVerificationEmailWithWarning(
        result.user.email,
        result.code,
      );

    return { warning };
  }
}

export default ResendVerificationUseCase;
