import {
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
import { UpdateProfileDto } from './dto/update-profile.dto';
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

  /**
   * Create/update the profile. Used by the onboarding "complete profile" step
   * (advances onboarding state) and by later profile editing (state preserved).
   */
  @Patch('me/profile')
  async updateProfile(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserResponse> {
    const user = await this.usersService.updateProfile(principal.id, dto);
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
