import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { type UserResponse, toUserResponse } from './user-response';
import { UsersService } from './users.service';

/**
 * Onboarding profile endpoints. All routes require a valid access token.
 */
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Current user's profile + onboarding state (used to resume onboarding). */
  @Get('me')
  async getMe(@CurrentUser() principal: AuthenticatedUser): Promise<UserResponse> {
    const user = await this.usersService.findById(principal.id);
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }
    return toUserResponse(user);
  }

  /** Complete the basic profile → PROFILE_COMPLETED. */
  @Patch('me/profile')
  async completeProfile(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: CompleteProfileDto,
  ): Promise<UserResponse> {
    if (new Date(dto.dateOfBirth).getTime() > Date.now()) {
      throw new BadRequestException({
        code: 'VAL_001',
        message: 'Date of birth cannot be in the future.',
      });
    }
    const user = await this.usersService.completeProfile(principal.id, dto);
    return toUserResponse(user);
  }

  /** Accept community guidelines → ONBOARDING_COMPLETED. */
  @Post('me/accept-guidelines')
  @HttpCode(HttpStatus.OK)
  async acceptGuidelines(@CurrentUser() principal: AuthenticatedUser): Promise<UserResponse> {
    const user = await this.usersService.acceptGuidelines(principal.id);
    return toUserResponse(user);
  }
}
