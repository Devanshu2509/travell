import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import type {
  ConversationDetailResponse,
  ConversationSummaryResponse,
  MessageResponse,
} from './conversation-response';
import { ConversationsService } from './conversations.service';
import { EditMessageDto, ListMessagesQueryDto, SendMessageDto } from './dto/message.dto';

/**
 * Conversation endpoints. Every route is scoped to the two people on the
 * booking — nobody else can read or post.
 *
 * There is deliberately no create endpoint: conversations are opened by the
 * Conversation domain reacting to a confirmed booking, so chat cannot exist
 * before payment.
 */
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  list(@CurrentUser() principal: AuthenticatedUser): Promise<ConversationSummaryResponse[]> {
    return this.conversationsService.listForUser(principal.id);
  }

  @Get(':id')
  getById(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ConversationDetailResponse> {
    return this.conversationsService.getById(principal.id, id);
  }

  /** A page of messages, oldest-first. `before` pages backwards through history. */
  @Get(':id/messages')
  listMessages(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMessagesQueryDto,
  ): Promise<MessageResponse[]> {
    return this.conversationsService.listMessages(principal.id, id, query.before);
  }

  @Post(':id/messages')
  @HttpCode(HttpStatus.CREATED)
  sendMessage(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ): Promise<MessageResponse> {
    return this.conversationsService.sendMessage(principal.id, id, dto.content);
  }
}

/** Message-scoped routes; a message id is globally unique so it needs no conversation prefix. */
@UseGuards(JwtAuthGuard)
@Controller('messages')
export class MessagesController {
  constructor(private readonly conversationsService: ConversationsService) {}

  /** Edit your own message. The result is flagged `isEdited`. */
  @Patch(':id')
  edit(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditMessageDto,
  ): Promise<MessageResponse> {
    return this.conversationsService.editMessage(principal.id, id, dto.content);
  }

  /** Soft-delete your own message; the thread keeps its shape. */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MessageResponse> {
    return this.conversationsService.deleteMessage(principal.id, id);
  }
}
