// src/paddle/paddle.service.ts
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

type CheckoutPayload = Record<string, any>;

@Injectable()
export class PaddleService {
  constructor(private readonly prisma: PrismaService) {}

  async recordCheckoutCompletion(userId: string, payload: CheckoutPayload) {
    if (!userId) {
      throw new BadRequestException('User id is required');
    }

    if (!payload) {
      throw new BadRequestException('Paddle payload is missing');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const lineItem = payload.items?.[0];
    if (!lineItem) {
      throw new BadRequestException('Checkout items are missing');
    }

    const currency = payload.currency_code ?? 'USD';
    const interval = lineItem.billing_cycle?.interval ?? 'month';
    const frequency = lineItem.billing_cycle?.frequency ?? 1;

    const unitPrice =
      lineItem?.totals?.subtotal ??
      lineItem?.recurring_totals?.subtotal ??
      payload?.totals?.subtotal ??
      0;

    const totalPaid =
      payload?.totals?.total ??
      lineItem?.recurring_totals?.total ??
      lineItem?.totals?.total ??
      unitPrice;

    const plan = await this.prisma.plan.upsert({
      where: { stripe_price_id: lineItem.price_id },
      update: {
        name: lineItem.price_name ?? lineItem.product?.name ?? 'Paddle Plan',
        description: lineItem.product?.description,
        price: this.toDecimal(unitPrice),
        currency,
        interval,
      },
      create: {
        name: lineItem.price_name ?? lineItem.product?.name ?? 'Paddle Plan',
        description: lineItem.product?.description,
        price: this.toDecimal(unitPrice),
        currency,
        interval,
        stripe_price_id: lineItem.price_id,
      },
    });

    const currentPeriodStart = payload.completed_at
      ? new Date(payload.completed_at)
      : new Date();
    const currentPeriodEnd = this.calculatePeriodEnd(
      currentPeriodStart,
      interval,
      frequency,
    );

    const paddleCustomerId =
      payload.customer?.id ?? user.billing_id ?? `paddle_${userId}`;
    const paddleSubscriptionId =
      payload.transaction_id ?? payload.id ?? `paddle_sub_${userId}`;
    const normalizedStatus =
      (payload.status ?? 'completed') === 'completed'
        ? 'active'
        : payload.status ?? 'completed';
    const isActive = normalizedStatus === 'active';

    const subscriptionData = {
      user_id: userId,
      stripe_customer_id: paddleCustomerId,
      stripe_subscription_id: paddleSubscriptionId,
      plan_id: plan.id,
      status: normalizedStatus,
      is_active: isActive,
      current_period_start: currentPeriodStart,
      current_period_end: currentPeriodEnd,
      cancel_at_period_end: false,
      canceled_at: null,
    };

    await this.prisma.subscription.upsert({
      where: { stripe_subscription_id: paddleSubscriptionId },
      update: subscriptionData,
      create: subscriptionData,
    });

    if (payload.customer?.id && payload.customer.id !== user.billing_id) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { billing_id: payload.customer.id },
      });
    }

    await this.persistPaymentTransaction(userId, payload, totalPaid, currency);

    return {
      success: true,
      message: 'Subscription recorded successfully',
    };
  }

  private async persistPaymentTransaction(
    userId: string,
    payload: CheckoutPayload,
    totalPaid: number,
    currency: string,
  ) {
    const reference =
      payload.transaction_id ?? payload.id ?? `paddle_txn_${userId}`;

    const existingTransaction = await this.prisma.paymentTransaction.findFirst({
      where: { reference_number: reference },
    });

    if (existingTransaction) {
      return existingTransaction;
    }

    return this.prisma.paymentTransaction.create({
      data: {
        user_id: userId,
        provider: 'paddle',
        type: 'subscription',
        order_id: payload.id,
        reference_number: reference,
        status: payload.status,
        raw_status: payload.payment?.status ?? payload.status,
        amount: this.toDecimal(totalPaid),
        currency,
        paid_amount: this.toDecimal(totalPaid),
        paid_currency: currency,
        store_id: payload.items?.[0]?.product?.id,
      },
    });
  }

  private calculatePeriodEnd(
    start: Date,
    interval: string,
    frequency: number,
  ): Date {
    const end = new Date(start);
    const normalizedFrequency = Number(frequency) || 1;

    switch (interval) {
      case 'day':
        end.setDate(end.getDate() + normalizedFrequency);
        break;
      case 'week':
        end.setDate(end.getDate() + 7 * normalizedFrequency);
        break;
      case 'year':
        end.setFullYear(end.getFullYear() + normalizedFrequency);
        break;
      default:
        end.setMonth(end.getMonth() + normalizedFrequency);
    }

    return end;
  }

  private toDecimal(value?: number | string) {
    const fallback = typeof value === 'number' || typeof value === 'string'
      ? value
      : 0;
    return new Prisma.Decimal(fallback);
  }
}
