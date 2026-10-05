// external imports
import { Command, CommandRunner } from 'nest-commander';
import * as fs from 'fs';
import * as path from 'path';
import { StringHelper } from '../common/helper/string.helper';
// internal imports
import appConfig from '../config/app.config';
import { UserRepository } from '../common/repository/user/user.repository';
import { PrismaService } from '../prisma/prisma.service';

@Command({ name: 'seed', description: 'prisma db seed' })
export class SeedCommand extends CommandRunner {
  constructor(private readonly prisma: PrismaService) {
    super();
  }
  async run(passedParam: string[]): Promise<void> {
    await this.seed(passedParam);
  }

  async seed(param: string[]) {
    try {

      // begin transaaction
      await this.prisma.$transaction(async ($tx) => {
        await this.roleSeed();
        await this.permissionSeed();
        await this.userSeed();
        await this.permissionRoleSeed();
        await this.serviceSeed();
        await this.blogSeed();
      });

    } catch (error) {
      throw error;
    }
  }

  //---- user section ----
  async userSeed() {
    let systemUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: appConfig().defaultUser.system.email },
          { username: appConfig().defaultUser.system.username },
        ],
      },
    });

    if (!systemUser) {
      systemUser = await UserRepository.createSuAdminUser({
        username: appConfig().defaultUser.system.username,
        email: appConfig().defaultUser.system.email,
        password: appConfig().defaultUser.system.password,
      });

      const existingRoleUser = await this.prisma.roleUser.findFirst({
        where: { user_id: systemUser.id, role_id: '1' },
      });
      if (!existingRoleUser) {
        await this.prisma.roleUser.create({
          data: {
            user_id: systemUser.id,
            role_id: '1',
          },
        });
      }
    }
  }

  async permissionSeed() {
    let i = 0;
    const permissions = [];
    const permissionGroups = [
      // (system level )super admin level permission
      { title: 'system_tenant_management', subject: 'SystemTenant' },
      // end (system level )super admin level permission
      { title: 'user_management', subject: 'User' },
      { title: 'role_management', subject: 'Role' },
      // Project
      { title: 'Project', subject: 'Project' },
      // Task
      {
        title: 'Task',
        subject: 'Task',
        scope: ['read', 'create', 'update', 'show', 'delete', 'assign'],
      },
      // Comment
      { title: 'Comment', subject: 'Comment' },
    ];

    for (const permissionGroup of permissionGroups) {
      if (permissionGroup['scope']) {
        for (const permission of permissionGroup['scope']) {
          permissions.push({
            id: String(++i),
            title: permissionGroup.title + '_' + permission,
            action: StringHelper.cfirst(permission),
            subject: permissionGroup.subject,
          });
        }
      } else {
        for (const permission of [
          'read',
          'create',
          'update',
          'show',
          'delete',
        ]) {
          permissions.push({
            id: String(++i),
            title: permissionGroup.title + '_' + permission,
            action: StringHelper.cfirst(permission),
            subject: permissionGroup.subject,
          });
        }
      }
    }

    await this.prisma.permission.createMany({
      data: permissions,
      skipDuplicates: true,
    });
  }

  async permissionRoleSeed() {
    const all_permissions = await this.prisma.permission.findMany();
    const su_admin_permissions = all_permissions.filter(function (permission) {
      return permission.title.substring(0, 25) == 'system_tenant_management_';
    });
    // const su_admin_permissions = all_permissions;

    // -----su admin permission---
    const adminPermissionRoleArray = [];
    for (const su_admin_permission of su_admin_permissions) {
      adminPermissionRoleArray.push({
        role_id: '1',
        permission_id: su_admin_permission.id,
      });
    }
    await this.prisma.permissionRole.createMany({
      data: adminPermissionRoleArray,
      skipDuplicates: true,
    });
    // -----------

    // ---admin---
    const project_admin_permissions = all_permissions.filter(
      function (permission) {
        return permission.title.substring(0, 25) != 'system_tenant_management_';
      },
    );

    const projectAdminPermissionRoleArray = [];
    for (const admin_permission of project_admin_permissions) {
      projectAdminPermissionRoleArray.push({
        role_id: '2',
        permission_id: admin_permission.id,
      });
    }
    await this.prisma.permissionRole.createMany({
      data: projectAdminPermissionRoleArray,
      skipDuplicates: true,
    });
    // -----------

    // ---project manager---
    const project_manager_permissions = all_permissions.filter(
      function (permission) {
        return (
          permission.title == 'project_read' ||
          permission.title == 'project_show' ||
          permission.title == 'project_update' ||
          permission.title.substring(0, 4) == 'Task' ||
          permission.title.substring(0, 7) == 'Comment'
        );
      },
    );

    const projectManagerPermissionRoleArray = [];
    for (const project_manager_permission of project_manager_permissions) {
      projectManagerPermissionRoleArray.push({
        role_id: '3',
        permission_id: project_manager_permission.id,
      });
    }
    await this.prisma.permissionRole.createMany({
      data: projectManagerPermissionRoleArray,
      skipDuplicates: true,
    });
    // -----------

    // ---member---
    const member_permissions = all_permissions.filter(function (permission) {
      return (
        permission.title == 'project_read' ||
        permission.title == 'project_show' ||
        permission.title == 'task_read' ||
        permission.title == 'task_show' ||
        permission.title == 'task_update' ||
        permission.title.substring(0, 7) == 'comment'
      );
    });

    const memberPermissionRoleArray = [];
    for (const project_manager_permission of member_permissions) {
      memberPermissionRoleArray.push({
        role_id: '4',
        permission_id: project_manager_permission.id,
      });
    }
    await this.prisma.permissionRole.createMany({
      data: memberPermissionRoleArray,
      skipDuplicates: true,
    });
    // -----------

    // ---viewer---
    const viewer_permissions = all_permissions.filter(function (permission) {
      return (
        permission.title == 'project_read' ||
        permission.title == 'project_show' ||
        permission.title == 'task_read' ||
        permission.title == 'comment_read'
      );
    });

    const viewerPermissionRoleArray = [];
    for (const viewer_permission of viewer_permissions) {
      viewerPermissionRoleArray.push({
        role_id: '5',
        permission_id: viewer_permission.id,
      });
    }
    await this.prisma.permissionRole.createMany({
      data: viewerPermissionRoleArray,
      skipDuplicates: true,
    });
    // -----------
  }

  async roleSeed() {
    await this.prisma.role.createMany({
      data: [
        // system role
        {
          id: '1',
          title: 'Super Admin', // system admin, do not assign to a tenant/user
          name: 'su_admin',
        },
        // organization role
        {
          id: '2',
          title: 'Admin',
          name: 'admin',
        },
        {
          id: '3',
          title: 'Project Manager',
          name: 'project_manager',
        },
        {
          id: '4',
          title: 'Member',
          name: 'member',
        },
        {
          id: '5',
          title: 'Viewer',
          name: 'viewer',
        },
      ],
      skipDuplicates: true,
    });
  }

  async serviceSeed() {
    let bannerImage: string | null = null;
    const bannerDir = path.join(process.cwd(), 'public/storage/banner');
    const servicesDir = path.join(process.cwd(), 'public/storage/services');

    if (fs.existsSync(bannerDir)) {
      const files = fs.readdirSync(bannerDir).filter((f) => !f.startsWith('.'));
      if (files.length > 0) {
        bannerImage = files[0];
        if (!fs.existsSync(servicesDir)) {
          fs.mkdirSync(servicesDir, { recursive: true });
        }
        const src = path.join(bannerDir, bannerImage);
        const dest = path.join(servicesDir, bannerImage);
        if (!fs.existsSync(dest)) {
          try {
            fs.copyFileSync(src, dest);
          } catch (e) {
            // ignore
          }
        }
      }
    }

    const services = [
      {
        name: 'Vehicle Wash',
        category: 'Car Wash & Detailing',
        location: 'Main Garage & Mobile Service Area',
        available_time: '08:00 AM - 08:00 PM',
        team_size: 3,
        description:
          'Comprehensive vehicle wash service including exterior foam wash, hand dry, interior vacuuming, dashboard polish, window cleaning, and tire shine treatment.',
        is_mobile: true,
        is_garage: true,
        image: 'vehicle-wash.png',
        status: 1,
      },
      {
        name: 'Wheel Fix',
        category: 'Wheel & Tire Services',
        location: 'Central Garage Service Center',
        available_time: '09:00 AM - 07:00 PM',
        team_size: 2,
        description:
          'Professional wheel repair, laser alignment, wheel balancing, rim curb rash repair, and tire puncture patching for all vehicle types.',
        is_mobile: true,
        is_garage: true,
        image: 'wheel-fix.png',
        status: 1,
      },
      {
        name: 'Store',
        category: 'Auto Care Accessories & Products',
        location: 'Garage Showroom & Online Store',
        available_time: '08:00 AM - 10:00 PM',
        team_size: 2,
        description:
          'Our official store offering premium car care shampoos, ceramic coatings, high-grade microfiber towels, interior scents, tire inflators, and car accessories.',
        is_mobile: false,
        is_garage: true,
        image: 'store.png',
        status: 1,
      },
    ];

    for (const s of services) {
      const existing = await this.prisma.service.findFirst({
        where: { name: s.name, deleted_at: null },
      });
      if (existing) {
        await this.prisma.service.update({
          where: { id: existing.id },
          data: s,
        });
      } else {
        await this.prisma.service.create({
          data: s,
        });
      }
    }
  }

  async blogSeed() {
    let admin = await this.prisma.user.findFirst({
      where: {
        OR: [{ type: 'admin' }, { email: appConfig().defaultUser.system.email }],
      },
    });

    if (!admin) {
      admin = await this.prisma.user.findFirst();
    }

    if (!admin) {
      return;
    }

    const blogs = [
      {
        title: '10 Essential Vehicle Wash Tips for Long-Lasting Paint Protection',
        sub_title: 'Keep your car looking showroom fresh with these expert detailing methods.',
        slug: '10-essential-vehicle-wash-tips',
        category: 'Vehicle Wash',
        content: `Keeping your vehicle clean is about more than just good looks—it is the first line of defense for your car's exterior paint and clear coat.

### 1. Always Use the Two-Bucket Method
Never dip a dirty sponge back into clean soapy water. Use one bucket for shampoo solution and a second bucket with clean water (and a grit guard) to rinse dirt off your wash mitt before reloading.

### 2. Choose pH-Neutral Car Shampoos
Household dish soap strips away protective wax and dries out rubber seals. Always choose automotive-specific, pH-neutral shampoos.

### 3. Wash from Top to Bottom
The lower panels of your car collect the heaviest road grime. Washing top to bottom ensures gravity carries dirt away without dragging grit across upper panels.

### 4. Microfiber Drying Towels
Avoid letting your vehicle air-dry in the sun to eliminate hard water mineral spots. Use a plush microfiber drying towel with gentle wiping pressure.

### 5. Regular Protection
Apply a ceramic spray coating or carnauba wax every 2 to 3 months to protect against UV rays, acid rain, and bird droppings.`,
        views: 145,
        is_featured: true,
        thumbnail: 'vehicle-wash.png',
        status: 1,
      },
      {
        title: 'Common Wheel & Rim Problems: How to Spot and Fix Them Early',
        sub_title: 'From curb rash to misalignment, learn how to keep your wheels safe and balanced.',
        slug: 'common-wheel-and-rim-problems',
        category: 'Wheel Fix',
        content: `Your vehicle's wheels and tires endure constant stress from potholes, curbs, and road debris. Detecting problems early prevents costly suspension damage and tire blowouts.

### Warning Signs Your Wheels Need Immediate Attention:
- **Vibration in the Steering Wheel:** Typically indicates unbalanced wheels or uneven tire wear.
- **Car Pulling to One Side:** A clear sign of improper wheel alignment.
- **Curb Rash on Alloy Wheels:** Scratches and gouges can compromise rim integrity and cause slow bead leaks if left untreated.
- **Uneven Tread Wear:** Suggests camber/toe misalignment or under-inflation.

### When to Seek Professional Wheel Fix:
Have your alignment and wheel balance inspected every 10,000 km or immediately after hitting a deep pothole. Our technicians provide laser alignment and rim restoration to bring your wheels back to factory specifications.`,
        views: 98,
        is_featured: true,
        thumbnail: 'wheel-fix.png',
        status: 1,
      },
      {
        title: 'Top Auto Care Products Every Driver Should Keep in Their Car',
        sub_title: 'Explore essential maintenance items and emergency cleaning supplies from our store.',
        slug: 'top-auto-care-products-every-driver-should-have',
        category: 'Store',
        content: `A well-equipped trunk makes car ownership stress-free. Whether you need quick emergency fixes or on-the-go spot cleaning, having the right products within reach is a game changer.

### Must-Have Supplies from Our Store:
1. **Quick Detailer Spray & Microfiber Cloth:** Perfect for quickly removing bird droppings or tree sap before they etch into the paint.
2. **Portable Digital Tire Inflator:** Maintain optimal tire pressure anywhere, anytime.
3. **Glass Cleaner (Ammonia-Free):** Ensures crystal-clear visibility through tinted and untinted windows.
4. **Interior Surface Wipes:** Keeps dashboards, screens, and leather upholstery clean and dust-free.
5. **Emergency Tire Puncture Kit:** A life-saver for roadside punctures when a spare tire is not readily available.

Visit our store today or order through the app to pick up these premium auto care essentials.`,
        views: 76,
        is_featured: false,
        thumbnail: 'store.png',
        status: 1,
      },
    ];

    for (const b of blogs) {
      const existing = await this.prisma.blog.findUnique({
        where: { slug: b.slug },
      });

      if (existing) {
        await this.prisma.blog.update({
          where: { id: existing.id },
          data: {
            ...b,
            user_id: admin.id,
          },
        });
      } else {
        await this.prisma.blog.create({
          data: {
            ...b,
            user_id: admin.id,
          },
        });
      }
    }
  }
}
