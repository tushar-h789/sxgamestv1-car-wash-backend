import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { PaddleService } from './paddle.service';
import { PaddleCheckoutCompleteDto } from './dto/checkout-complete.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';

@ApiTags('paddle')
@Controller('paddle')
export class PaddleController {
  constructor(private readonly paddleService: PaddleService) {}

  @Post('create-checkout')
  @UseGuards(JwtAuthGuard)
  async createCheckout(
    @Req() req: Request,
    @Body() body: PaddleCheckoutCompleteDto,
  ) {
      console.log(req.user?.userId);
    const authedUserId = req.user?.userId;
    if (authedUserId && authedUserId !== body.userId) {
      throw new ForbiddenException('Authenticated user does not match payload');
    }

    return this.paddleService.recordCheckoutCompletion(body.userId, body.data);
  }

//   @Post('checkout-complete')
//   @ApiBearerAuth()
//   async checkoutComplete(
//     @Req() req: Request,
//     @Body() body: PaddleCheckoutCompleteDto,
//   ) {
//     const authedUserId = req.user?.userId;
//     console.log(authedUserId, body.userId);
//     if (authedUserId && authedUserId !== body.userId) {
//       throw new ForbiddenException('Authenticated user does not match payload');
//     }

//     return this.paddleService.recordCheckoutCompletion(body.userId, body.data);
//   }
}

