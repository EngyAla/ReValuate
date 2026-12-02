import type { Request, Response } from 'express';

/** The authenticated principal attached by `JwtAuthGuard`. */
export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface RequestWithId extends Request {
  requestId?: string;
}

export interface RequestWithUser extends RequestWithId {
  user?: AuthenticatedUser;
}

/** Minimal shape of `Express.Multer.File` we rely on. */
export interface UploadedFile {
  fieldname: string;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export type { Request, Response };
