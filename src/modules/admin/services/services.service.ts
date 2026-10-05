import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import appConfig from '../../../config/app.config';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  private formatImageUrl(image?: string | null): string | null {
    if (!image) return null;
    if (image.startsWith('http://') || image.startsWith('https://')) {
      return image;
    }
    const baseUrl = (
      process.env.BACKEND_APP_URL ||
      process.env.APP_URL ||
      appConfig().app.backend_app_url ||
      appConfig().app.url ||
      ''
    ).replace(/\/$/, '');

    const cleanPath = image.startsWith('/storage/')
      ? image
      : `/storage/services/${image.replace(/^\//, '')}`;

    return `${baseUrl}${encodeURI(cleanPath)}`;
  }

  async create(createServiceDto: CreateServiceDto, additionalImage?: Express.Multer.File) {
    try {
      const service = await this.prisma.service.create({
        data: {
          name: createServiceDto.service_name,
          category: createServiceDto.service_category,
          location: createServiceDto.location,
          available_time: createServiceDto.available_time,
          team_size: Number(createServiceDto.team_size),
          description: createServiceDto.descriptions,
          is_mobile: Boolean(createServiceDto.mobile),
          is_garage: Boolean(createServiceDto.garage),
          image: additionalImage?.filename || null,
          status: 1,
        },
      });

      return {
        success: true,
        message: 'Service created successfully',
        data: {
          ...service,
          imageUrl: this.formatImageUrl(service.image),
        },
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to create service',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async findAll() {
    try {
      const services = await this.prisma.service.findMany({
        where: {
          deleted_at: null,
        },
        orderBy: {
          created_at: 'desc',
        },
      });
  
      return {
        success: true,
        message: 'Services retrieved successfully',
        data: services.map(ser => ({
          ...ser,
          imageUrl: this.formatImageUrl(ser.image),
        })),
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to retrieve services',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async findOne(id: string) {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id },
      });
  
      if (!service) {
        throw new HttpException('Service not found', HttpStatus.NOT_FOUND);
      }
  
      return {
        success: true,
        message: 'Service retrieved successfully',
        data: {
          ...service,
          imageUrl: this.formatImageUrl(service.image),
        },
      };
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to retrieve service',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}