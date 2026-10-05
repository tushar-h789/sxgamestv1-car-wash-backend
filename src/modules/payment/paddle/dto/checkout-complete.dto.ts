import { IsNotEmpty, IsObject, IsString } from 'class-validator';

export class PaddleCheckoutCompleteDto {
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsObject()
  @IsNotEmpty()
  data: Record<string, any>;
}

