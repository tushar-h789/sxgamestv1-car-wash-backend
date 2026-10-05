import { Module } from '@nestjs/common';
import { StripeModule } from './stripe/stripe.module';
import { PaddleModule } from './paddle/paddle.module';

@Module({
  imports: [StripeModule, PaddleModule],
})
export class PaymentModule {}
