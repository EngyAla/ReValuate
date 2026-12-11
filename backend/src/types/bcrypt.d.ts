declare module 'bcrypt' {
  /**
   * Minimal ambient declaration for `bcrypt@6`, which ships no types of its own.
   * Only the surface used by this project is declared.
   */
  export function hash(data: string | Buffer, saltOrRounds: string | number): Promise<string>;
  export function hashSync(data: string | Buffer, saltOrRounds: string | number): string;
  export function compare(data: string | Buffer, encrypted: string): Promise<boolean>;
  export function compareSync(data: string | Buffer, encrypted: string): boolean;
  export function genSalt(rounds?: number): Promise<string>;
}
