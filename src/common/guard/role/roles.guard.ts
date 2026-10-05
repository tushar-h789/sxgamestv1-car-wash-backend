import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator';
import { Role } from './role.enum';
import { UserRepository } from '../../../common/repository/user/user.repository';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    
    const userDetails = await UserRepository.getUserDetails(user.userId);
    
    if (!userDetails) {
      return false;
    }

    const hasPermission =
      userDetails.type === 'su_admin' ||
      requiredRoles.some(
        (role) =>
          userDetails.type === role ||
          userDetails.type?.includes(role) ||
          (role === Role.ADMIN &&
            (userDetails.type === 'admin' || userDetails.type === 'provider')) ||
          userDetails.role_users?.some(
            (ru) =>
              ru.role?.name === role ||
              (role === Role.ADMIN &&
                (ru.role?.name === 'admin' || ru.role?.name === 'su_admin')),
          ),
      );

    if (hasPermission) {
      return true;
    } else {
      throw new HttpException(
        'You do not have permission to access this resource',
        HttpStatus.FORBIDDEN,
      );
    }
  }
}
