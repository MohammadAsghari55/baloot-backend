interface IBcryptService {
  hash(plain: string): Promise<string>;
  compare(plain: string, hashed: string): Promise<boolean>;
  safeCompare(a: string, b: string): boolean;
}

export default IBcryptService;
