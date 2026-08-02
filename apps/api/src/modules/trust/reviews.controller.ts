import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { CreateReplyDto, CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import type { ReviewResponse } from './review-response';
import { ReviewsService } from './reviews.service';

/**
 * Reviews. A review is only possible on a completed booking, which is why there
 * is no admin path to create one — reputation is earned through the funnel or
 * not at all.
 */
@UseGuards(JwtAuthGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  /** Traveller reviews the host on a completed booking. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
  ): Promise<ReviewResponse> {
    return this.reviewsService.create(principal.id, dto);
  }

  /** The signed-in traveller's own reviews. Declared before `:id`. */
  @Get('me')
  listMine(@CurrentUser() principal: AuthenticatedUser): Promise<ReviewResponse[]> {
    return this.reviewsService.listForTraveller(principal.id);
  }

  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<ReviewResponse> {
    return this.reviewsService.getById(id);
  }

  /** Revise your own review within 48 hours of posting. */
  @Patch(':id')
  update(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReviewDto,
  ): Promise<ReviewResponse> {
    return this.reviewsService.update(principal.id, id, dto);
  }

  /** The reviewed host's single public response. */
  @Post(':id/reply')
  @HttpCode(HttpStatus.CREATED)
  reply(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReplyDto,
  ): Promise<ReviewResponse> {
    return this.reviewsService.reply(principal.id, id, dto);
  }
}

/**
 * A host's public reputation and reviews.
 *
 * Served by Trust rather than the Hosts domain so the arrow stays one-way:
 * Trust reads hosts, nothing reads Trust. The host profile screen calls both.
 */
@UseGuards(JwtAuthGuard)
@Controller('hosts')
export class HostReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get(':id/reviews')
  listForHost(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewsService.listForHost(id);
  }
}
