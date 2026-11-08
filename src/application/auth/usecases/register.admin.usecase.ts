import { RegisterDto } from "../../../shared/validators/auth/register.schema.js";
import UserDomainService from "../../../domains/user/services/user.domain.service.js";
import IUserApplicationService from "../../../domains/user/Interfaces/iuser.application.service.js";
import IBcryptService from "../../../domains/user/Interfaces/ibcrypt.service.js";
import IEmailOrchestrationService from "../../../domains/user/Interfaces/iemail.orchestration.service.js";
import IRegisterAdminService from "../../../domains/user/Interfaces/iregister.admin.service.js";
import AppError from "../../../shared/errors/app.error.js";

class RegisterAdminUseCase {
  constructor(
    private userDomainService: UserDomainService,
    private userApplicationService: IUserApplicationService,
    private bcryptService: IBcryptService,
    private emailOrchestrationService: IEmailOrchestrationService,
    private registerAdminService: IRegisterAdminService,
  ) {}

  async execute(dto: RegisterDto, superAdminId: string, userRole: string) {
    if (userRole !== "super_admin") {
      throw AppError.forbidden("INVALID_ROLE");
    }

    const redisNewAdmin =
      await this.registerAdminService.getPendingAdmin(superAdminId);

    if (redisNewAdmin) {
      throw AppError.conflict("PENDING_ADMIN_REQUEST_EXISTS");
    }

    const existingEmail = await this.userApplicationService.readByIdentifier(
      dto.email,
    );

    const existingUsername = await this.userApplicationService.readByIdentifier(
      dto.username,
    );

    await this.userDomainService.checkUniqueness(
      existingEmail,
      existingUsername,
    );

    const superAdmin = await this.userApplicationService.readById(superAdminId);

    if (!superAdmin) {
      throw AppError.notFound("NOT_FOUND");
    }

    const hashedPassword = await this.bcryptService.hash(dto.password);

    const superAdminCreationCode =
      this.emailOrchestrationService.generateVerificationCode();

    const saved = await this.registerAdminService.savePendingAdmin(
      superAdminId,
      {
        email: dto.email,
        username: dto.username,
        passwordHash: hashedPassword,
        role: "admin",
      },
      superAdminCreationCode,
    );

    if (!saved) {
      throw AppError.fromCode("TOO_MANY_REQUESTS");
    }

    const warning =
      await this.emailOrchestrationService.sendVerificationEmailWithWarning(
        superAdmin.email,
        superAdminCreationCode,
      );

    return warning;
  }
}

export default RegisterAdminUseCase;
