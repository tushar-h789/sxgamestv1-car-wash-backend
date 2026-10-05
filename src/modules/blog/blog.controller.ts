import { Controller, Get, Param, Req } from '@nestjs/common';
import { BlogService } from './blog.service';
import { Request } from 'express';

@Controller(['blog', 'blogs'])
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

  @Get(['', 'recent'])
  async findAll() {
    try {
      return await this.blogService.findAll();
    } catch (error) {
      return {
        status: false,
        message: error.message,
      };
    }
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request) {
    try {
      const userId = (req as any).user?.userId;
      return await this.blogService.findOne(id, userId);
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
