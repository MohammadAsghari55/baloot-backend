import User from "../../../domains/user/entities/user.entity.js";
import PasswordHistory from "../../../domains/user/entities/password.history.entity.js";
import IDatabaseClient from "../../../domains/shared/interfaces/idatabase.client.js";
import IUserApplicationService from "../../../domains/user/Interfaces/iuser.application.service.js";
import IUserRepository from "../../../domains/user/repositories/iuser.repository.js";

class UserApplicationService implements IUserApplicationService {
  constructor(private userRepository: IUserRepository) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByEmail(email);
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findByUsername(username);
  }

  async findByIdentifier(
    identifier: string,
    client: IDatabaseClient,
  ): Promise<User | null> {
    return this.userRepository.findByIdentifier(identifier, client);
  }

  async readByIdentifier(
    identifier: string,
  ): Promise<Pick<User, "id" | "email"> | null> {
    return this.userRepository.readByIdentifier(identifier);
  }

  async findById(
    userId: string,
    client: IDatabaseClient,
  ): Promise<User | null> {
    return this.userRepository.findById(userId, client);
  }

  async readById(userId: string): Promise<User | null> {
    return this.userRepository.readById(userId);
  }

  async save(user: User, client: IDatabaseClient): Promise<void> {
    await this.userRepository.save(user, client);
  }

  async saveAdmin(
    user: User,
    maxAdmins: number,
    client: IDatabaseClient,
  ): Promise<boolean> {
    return this.userRepository.saveAdmin(user, maxAdmins, client);
  }

  async updateEmailVerified(
    userId: string,
    verified: boolean,
    client: IDatabaseClient,
  ): Promise<void> {
    await this.userRepository.updateEmailVerified(userId, verified, client);
  }

  async updatePassword(
    userId: string,
    hashedPassword: string,
    passwordChangeTry: number,
    passwordChangeLockedUntil: Date | null,
    client: IDatabaseClient,
  ): Promise<void> {
    await this.userRepository.updatePassword(
      userId,
      hashedPassword,
      passwordChangeTry,
      passwordChangeLockedUntil,
      client,
    );
  }

  async updatePasswordChangeFields(
    userId: string,
    passwordChangeTry: number,
    passwordChangeLockedUntil: Date | null,
    client: IDatabaseClient,
  ): Promise<void> {
    await this.userRepository.updatePasswordChangeFields(
      userId,
      passwordChangeTry,
      passwordChangeLockedUntil,
      client,
    );
  }

  async updateUserProfile(
    userId: string,
    data: {
      firstName: string;
      lastName: string;
      address: string;
      phoneNumber: string;
      birthDate?: Date | null;
    },
    client: IDatabaseClient,
  ): Promise<number> {
    return this.userRepository.updateUserProfile(userId, data, client);
  }

  async increaseVersion(
    userId: string,
    client: IDatabaseClient,
  ): Promise<number> {
    return this.userRepository.increaseVersion(userId, client);
  }

  async incrementWrongPasswordNumber(
    userId: string,
    client: IDatabaseClient,
  ): Promise<number> {
    return this.userRepository.incrementWrongPasswordNumber(userId, client);
  }

  async resetWrongPasswordNumber(
    userId: string,
    client: IDatabaseClient,
  ): Promise<void> {
    await this.userRepository.resetWrongPasswordNumber(userId, client);
  }

  async setWrongPasswordUntil(
    userId: string,
    until: Date,
    client: IDatabaseClient,
  ): Promise<void> {
    await this.userRepository.setWrongPasswordUntil(userId, until, client);
  }

  async findRecentPasswordsByUserId(
    userId: string,
    limit: number,
    client: IDatabaseClient,
  ): Promise<PasswordHistory[]> {
    return this.userRepository.findRecentPasswordsByUserId(
      userId,
      limit,
      client,
    );
  }

  async savePassword(
    userId: string,
    passwordHash: string,
    client: IDatabaseClient,
  ): Promise<void> {
    return this.userRepository.savePassword(userId, passwordHash, client);
  }

  async prunePasswordHistory(
    userId: string,
    client: IDatabaseClient,
  ): Promise<void> {
    return this.userRepository.prunePasswordHistory(userId, client);
  }
}

export default UserApplicationService;
