class AppError(Exception):
    pass


class NotFoundError(AppError):
    pass

class AuthorizationError(AppError):
    pass

class ExternalServiceError(AppError):
    pass
