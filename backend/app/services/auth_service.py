from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import DUMMY_HASH, create_access_token, hash_password, verify_password
from app.models import User
from app.repositories.users import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenOut, UserOut


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def register(self, data: RegisterRequest) -> TokenOut:
        email = data.email.lower()
        if self.users.get_by_email(email):
            raise ConflictError("An account with this email already exists")
        try:
            user = self.users.add(
                User(
                    full_name=data.full_name,
                    email=email,
                    hashed_password=hash_password(data.password),
                )
            )
            self.db.commit()
        except IntegrityError as exc:  # concurrent registration of the same email
            self.db.rollback()
            raise ConflictError("An account with this email already exists") from exc
        return self._token_for(user)

    def login(self, data: LoginRequest) -> TokenOut:
        user = self.users.get_by_email(data.email.lower())
        valid = verify_password(data.password, user.hashed_password if user else DUMMY_HASH)
        if not user or not valid or not user.is_active:
            raise UnauthorizedError("Incorrect email or password")
        return self._token_for(user)

    def _token_for(self, user: User) -> TokenOut:
        return TokenOut(
            access_token=create_access_token(user.id), user=UserOut.model_validate(user)
        )
