import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class UpdatePaddleDto {
    @IsString()
    @IsNotEmpty()
    userId: string;

    @IsEmail()
    @IsNotEmpty()
    email: string;
} 