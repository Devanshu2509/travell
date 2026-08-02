import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import type { BookingDetailResponse, BookingSummaryResponse } from './booking-response';
import { BookingsService } from './bookings.service';
import { AcceptBookingDto } from './dto/accept-booking.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { RejectBookingDto } from './dto/reject-booking.dto';

/**
 * Booking endpoints. Every route requires a valid access token, and every read
 * or write is scoped to the caller's role on that booking — a booking is only
 * ever visible to its traveller or its host.
 *
 * Route order matters: the literal `/me` and `/host` paths are declared before
 * `/:id` so they are not captured by the UUID parameter.
 */
@UseGuards(JwtAuthGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  /** Traveller submits a booking request to a host. */
  @Post()
  create(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingDetailResponse> {
    return this.bookingsService.create(principal.id, dto);
  }

  /** Bookings the caller requested as a traveller. */
  @Get('me')
  listMine(@CurrentUser() principal: AuthenticatedUser): Promise<BookingSummaryResponse[]> {
    return this.bookingsService.listForTraveller(principal.id);
  }

  /** Requests addressed to the caller as a host. */
  @Get('host')
  listForHost(@CurrentUser() principal: AuthenticatedUser): Promise<BookingSummaryResponse[]> {
    return this.bookingsService.listForHost(principal.id);
  }

  @Get(':id')
  getById(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDetailResponse> {
    return this.bookingsService.getById(principal.id, id);
  }

  /** Host accepts: PENDING → ACCEPTED, opening the payment window. */
  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  accept(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptBookingDto,
  ): Promise<BookingDetailResponse> {
    return this.bookingsService.accept(principal.id, id, dto.note);
  }

  /** Host rejects: PENDING → REJECTED, with a structured reason. */
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectBookingDto,
  ): Promise<BookingDetailResponse> {
    return this.bookingsService.reject(principal.id, id, dto.reasonCode, dto.reasonNote);
  }
}
