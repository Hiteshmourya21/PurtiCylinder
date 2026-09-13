import { HttpException, HttpStatus } from '@nestjs/common';

// Every thrown error carries a stable, machine-readable `code`. The backend
// never localizes messages — the frontend's i18n layer translates by `code`
// (falling back to the English `message` if a translation is missing), so
// localization ownership stays on one side. See futureImprovement.md / frontend.md.
export class AppException extends HttpException {
  constructor(code: string, message: string, status: HttpStatus = HttpStatus.BAD_REQUEST) {
    super({ success: false, code, message }, status);
  }
}

export class NotFoundAppException extends AppException {
  constructor(code: string, message: string) {
    super(code, message, HttpStatus.NOT_FOUND);
  }
}

export class ForbiddenAppException extends AppException {
  constructor(code: string, message: string) {
    super(code, message, HttpStatus.FORBIDDEN);
  }
}

export class UnauthorizedAppException extends AppException {
  constructor(code: string, message: string) {
    super(code, message, HttpStatus.UNAUTHORIZED);
  }
}

export class ConflictAppException extends AppException {
  constructor(code: string, message: string) {
    super(code, message, HttpStatus.CONFLICT);
  }
}
