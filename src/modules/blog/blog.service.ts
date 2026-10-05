import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { SojebStorage } from 'src/common/lib/Disk/SojebStorage';
import appConfig from 'src/config/app.config';

@Injectable()
export class BlogService {
  constructor(private prisma: PrismaService) {}

  private formatThumbnailUrl(thumbnail?: string | null, category?: string | null): string {
    let img = thumbnail;
    if (!img) {
      const cat = (category || '').toLowerCase();
      if (cat.includes('wheel')) {
        img = 'wheel-fix.png';
      } else if (cat.includes('store')) {
        img = 'store.png';
      } else {
        img = 'vehicle-wash.png';
      }
    }

    if (img.startsWith('http://') || img.startsWith('https://')) {
      return img;
    }

    const baseUrl = (
      process.env.APP_URL ||
      process.env.BACKEND_APP_URL ||
      appConfig().app.url ||
      ''
    ).replace(/\/$/, '');

    const cleanPath = img.startsWith('/storage')
      ? img
      : `/storage/blog/${img.replace(/^\//, '')}`;

    return `${baseUrl}${encodeURI(cleanPath)}`;
  }

  private formatAvatarUrl(avatar?: string | null): string | null {
    if (!avatar) return null;
    if (avatar.startsWith('http://') || avatar.startsWith('https://')) {
      return avatar;
    }

    const baseUrl = (
      process.env.APP_URL ||
      process.env.BACKEND_APP_URL ||
      appConfig().app.url ||
      ''
    ).replace(/\/$/, '');

    const cleanPath = avatar.startsWith('/storage')
      ? avatar
      : `/storage/avatar/${avatar.replace(/^\//, '')}`;

    return `${baseUrl}${encodeURI(cleanPath)}`;
  }

  async findAll() {
    try {
      const blogs = await this.prisma.blog.findMany({
        where: {
          deleted_at: null,
        },
        orderBy: {
          created_at: 'desc',
        },
        select: {
          id: true,
          title: true,
          sub_title: true,
          slug: true,
          content: true,
          thumbnail: true,
          category: true,
          views: true,
          is_featured: true,
          created_at: true,
          updated_at: true,
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
        },
      });

      // Add thumbnail URLs and format the response
      const blogsWithUrls = blogs.map((blog) => {
        const fullThumbnailUrl = this.formatThumbnailUrl(
          blog.thumbnail,
          blog.category || blog.title,
        );
        const fullAvatarUrl = this.formatAvatarUrl(blog.user?.avatar);

        // Auto persist default thumbnail if missing
        if (!blog.thumbnail) {
          const cat = (blog.category || blog.title || '').toLowerCase();
          const defaultThumb = cat.includes('wheel')
            ? 'wheel-fix.png'
            : cat.includes('store')
              ? 'store.png'
              : 'vehicle-wash.png';
          this.prisma.blog
            .update({
              where: { id: blog.id },
              data: { thumbnail: defaultThumb },
            })
            .catch(() => {});
        }

        return {
          ...blog,
          thumbnail:
            blog.thumbnail ||
            (blog.category?.toLowerCase().includes('wheel')
              ? 'wheel-fix.png'
              : blog.category?.toLowerCase().includes('store')
                ? 'store.png'
                : 'vehicle-wash.png'),
          thumbnail_url: fullThumbnailUrl,
          thumbnailUrl: fullThumbnailUrl,
          image_url: fullThumbnailUrl,
          imageUrl: fullThumbnailUrl,
          total_views: blog.views || 0,
          user: blog.user
            ? {
                ...blog.user,
                avatar_url: fullAvatarUrl,
                avatarUrl: fullAvatarUrl,
              }
            : null,
        };
      });

      return {
        success: true,
        data: blogsWithUrls,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async findOne(id: string, userId?: string) {
    try {
      if (userId) {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
        });

        if (user) {
          const existingView = await this.prisma.blogView.findUnique({
            where: {
              blog_id_user_id: {
                blog_id: id,
                user_id: userId,
              },
            },
          });

          if (!existingView) {
            await this.prisma.$transaction([
              this.prisma.blogView.create({
                data: {
                  blog_id: id,
                  user_id: userId,
                },
              }),
              this.prisma.blog.update({
                where: { id },
                data: {
                  views: {
                    increment: 1,
                  },
                },
              }),
            ]);
          }
        }
      }

      const blog = await this.prisma.blog.findUnique({
        where: {
          id: id,
          deleted_at: null,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
        },
      });

      if (!blog) {
        return {
          success: false,
          message: 'Blog not found',
        };
      }

      const fullThumbnailUrl = this.formatThumbnailUrl(
        blog.thumbnail,
        blog.category || blog.title,
      );
      const fullAvatarUrl = this.formatAvatarUrl(blog.user?.avatar);

      const blogWithUrls = {
        ...blog,
        thumbnail_url: fullThumbnailUrl,
        thumbnailUrl: fullThumbnailUrl,
        image_url: fullThumbnailUrl,
        imageUrl: fullThumbnailUrl,
        total_views: blog.views || 0,
        user: blog.user
          ? {
              ...blog.user,
              avatar_url: fullAvatarUrl,
              avatarUrl: fullAvatarUrl,
            }
          : null,
      };

      return {
        success: true,
        data: blogWithUrls,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
