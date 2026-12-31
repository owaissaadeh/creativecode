import { db } from "./db";
import { sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { pageItems } from "@shared/schema";

export async function migrateDb() {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(36) PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'sales',
        commission_rate DECIMAL(5,2) NOT NULL DEFAULT 10,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS leads (
        id VARCHAR(36) PRIMARY KEY,
        name TEXT NOT NULL,
        company_name TEXT,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        service_type TEXT NOT NULL,
        budget TEXT,
        message TEXT,
        source TEXT DEFAULT 'direct',
        status TEXT NOT NULL DEFAULT 'New',
        assigned_to VARCHAR(36) REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS clients (
        id VARCHAR(36) PRIMARY KEY,
        sales_id VARCHAR(36) REFERENCES users(id),
        client_name TEXT NOT NULL,
        company_name TEXT,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        service_type TEXT NOT NULL,
        deal_value DECIMAL(12,2) NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'New Lead',
        next_meeting_date TIMESTAMP,
        notes TEXT[] NOT NULL DEFAULT '{}',
        lead_id VARCHAR(36) REFERENCES leads(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS commissions (
        id VARCHAR(36) PRIMARY KEY,
        sales_id VARCHAR(36) NOT NULL REFERENCES users(id),
        client_id VARCHAR(36) NOT NULL REFERENCES clients(id),
        deal_value DECIMAL(12,2) NOT NULL,
        commission_rate DECIMAL(5,2) NOT NULL,
        commission_amount DECIMAL(12,2) NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS page_items (
        id VARCHAR(36) PRIMARY KEY,
        item_type TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        description TEXT,
        icon TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}',
        order_index INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS consultations (
        id VARCHAR(36) PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        company_name TEXT,
        service_type TEXT NOT NULL,
        consultation_date TEXT NOT NULL,
        consultation_time TEXT NOT NULL,
        message TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_notes TEXT,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);

    await db.execute(sql`CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(36) PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        assigned_to VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
        created_by VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        due_date DATE,
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'todo',
        related_lead_id VARCHAR(36) REFERENCES leads(id) ON DELETE SET NULL,
        related_client_id VARCHAR(36) REFERENCES clients(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`ALTER TABLE page_items ADD COLUMN IF NOT EXISTS image_urls TEXT[] NOT NULL DEFAULT '{}'`);
    await db.execute(sql`ALTER TABLE page_items ADD COLUMN IF NOT EXISTS link TEXT`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS client_users (
        id VARCHAR(36) PRIMARY KEY,
        client_id VARCHAR(36) NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        is_active BOOLEAN NOT NULL DEFAULT true,
        last_login_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_client_users_client_id ON client_users(client_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS projects (
        id VARCHAR(36) PRIMARY KEY,
        client_id VARCHAR(36) NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        start_date DATE,
        target_end_date DATE,
        owner_staff_id VARCHAR(36) REFERENCES users(id),
        created_by VARCHAR(36) NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_projects_client_id ON projects(client_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS project_stages (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        sequence INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'not_started',
        planned_date DATE,
        started_at TIMESTAMP,
        submitted_for_review_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_project_stages_project_id ON project_stages(project_id, sequence)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS deliverables (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        stage_id VARCHAR(36) REFERENCES project_stages(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL DEFAULT 'file',
        url TEXT,
        file_name TEXT,
        object_key TEXT,
        mime_type TEXT,
        file_size INTEGER,
        version INTEGER NOT NULL DEFAULT 1,
        uploaded_by VARCHAR(36) NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_deliverables_project_id ON deliverables(project_id)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_deliverables_stage_id ON deliverables(stage_id)`);
    await db.execute(sql`ALTER TABLE deliverables ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'file'`);
    await db.execute(sql`ALTER TABLE deliverables ADD COLUMN IF NOT EXISTS url TEXT`);
    await db.execute(sql`ALTER TABLE deliverables ALTER COLUMN file_name DROP NOT NULL`);
    await db.execute(sql`ALTER TABLE deliverables ALTER COLUMN object_key DROP NOT NULL`);
    await db.execute(sql`ALTER TABLE deliverables ALTER COLUMN mime_type DROP NOT NULL`);
    await db.execute(sql`ALTER TABLE deliverables ALTER COLUMN file_size DROP NOT NULL`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS deliverable_views (
        id VARCHAR(36) PRIMARY KEY,
        deliverable_id VARCHAR(36) NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        client_user_id VARCHAR(36) NOT NULL REFERENCES client_users(id),
        viewed_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_deliverable_views_deliverable_id ON deliverable_views(deliverable_id)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_deliverable_views_project_id ON deliverable_views(project_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS project_comments (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        stage_id VARCHAR(36) REFERENCES project_stages(id) ON DELETE CASCADE,
        author_type TEXT NOT NULL,
        author_client_user_id VARCHAR(36) REFERENCES client_users(id),
        author_staff_id VARCHAR(36) REFERENCES users(id),
        body TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_project_comments_project_id ON project_comments(project_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS approvals (
        id VARCHAR(36) PRIMARY KEY,
        stage_id VARCHAR(36) NOT NULL REFERENCES project_stages(id) ON DELETE CASCADE,
        decision TEXT NOT NULL,
        client_comment TEXT,
        approved_by_client_user_id VARCHAR(36) NOT NULL REFERENCES client_users(id),
        stage_title_snapshot TEXT NOT NULL,
        project_name_snapshot TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_approvals_stage_id ON approvals(stage_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        client_id VARCHAR(36) NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        priority TEXT NOT NULL DEFAULT 'medium',
        assigned_to VARCHAR(36) REFERENCES users(id),
        created_by_client_user_id VARCHAR(36) NOT NULL REFERENCES client_users(id),
        resolved_at TIMESTAMP,
        closed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_support_tickets_project_id ON support_tickets(project_id)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_support_tickets_client_id ON support_tickets(client_id)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON support_tickets(assigned_to)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS ticket_messages (
        id VARCHAR(36) PRIMARY KEY,
        ticket_id VARCHAR(36) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        sender_type TEXT NOT NULL,
        sender_client_user_id VARCHAR(36) REFERENCES client_users(id),
        sender_staff_id VARCHAR(36) REFERENCES users(id),
        body TEXT NOT NULL,
        attachment_file_name TEXT,
        attachment_object_key TEXT,
        attachment_mime_type TEXT,
        attachment_file_size INTEGER,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON ticket_messages(ticket_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS contracts (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
        total_value DECIMAL(12,2) NOT NULL,
        file_name TEXT NOT NULL,
        object_key TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        uploaded_by VARCHAR(36) NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_contracts_project_id ON contracts(project_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payments (
        id VARCHAR(36) PRIMARY KEY,
        project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        amount DECIMAL(12,2) NOT NULL,
        label TEXT NOT NULL,
        due_date DATE,
        status TEXT NOT NULL DEFAULT 'pending',
        received_by_staff_id VARCHAR(36) REFERENCES users(id),
        received_at TIMESTAMP,
        receipt_file_name TEXT,
        receipt_object_key TEXT,
        receipt_mime_type TEXT,
        receipt_file_size INTEGER,
        created_by VARCHAR(36) NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_payments_project_id ON payments(project_id)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS recurring_charges (
        id VARCHAR(36) PRIMARY KEY,
        client_id VARCHAR(36) NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        amount DECIMAL(12,2) NOT NULL,
        frequency TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        next_send_date DATE NOT NULL,
        last_sent_at TIMESTAMP,
        created_by VARCHAR(36) NOT NULL REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_recurring_charges_client_id ON recurring_charges(client_id)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_recurring_charges_status_next_send_date ON recurring_charges(status, next_send_date)`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS recurring_charge_sends (
        id VARCHAR(36) PRIMARY KEY,
        charge_id VARCHAR(36) NOT NULL REFERENCES recurring_charges(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        error_message TEXT,
        sent_at TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_recurring_charge_sends_charge_id ON recurring_charge_sends(charge_id)`);

    console.log("✅ Database tables ready");

    await seedPageItems();

  } catch (err) {
    console.error("Migration error:", err);
    throw err;
  }
}

async function seedPageItems() {
  const existing = await db.execute(sql`SELECT COUNT(*) as count FROM page_items`);
  const count = Number((existing.rows[0] as any).count);
  if (count > 0) return;

  const services = [
    { id: randomUUID(), item_type: "service", title: "تطوير التطبيقات", subtitle: "ويب وموبايل", description: "نبني تطبيقات ويب وموبايل متطورة بأحدث التقنيات وأفضل تجربة مستخدم", icon: "Code2", tags: ["React", "Node.js", "Flutter"], order_index: 1 },
    { id: randomUUID(), item_type: "service", title: "الذكاء الاصطناعي", subtitle: "حلول AI مخصصة", description: "حلول ذكاء اصطناعي مخصصة لتحسين أعمالك وأتمتة عملياتك بذكاء", icon: "Brain", tags: ["Python", "LLM", "NLP"], order_index: 2 },
    { id: randomUUID(), item_type: "service", title: "أتمتة العمليات", subtitle: "توفير الوقت والتكاليف", description: "نؤتمت عملياتك التجارية لتوفير الوقت والتكاليف وزيادة الإنتاجية", icon: "Zap", tags: ["Automation", "Workflow", "API"], order_index: 3 },
    { id: randomUUID(), item_type: "service", title: "الأنظمة المتكاملة", subtitle: "إدارة شاملة", description: "أنظمة إدارة متكاملة تلبي جميع احتياجات مؤسستك في مكان واحد", icon: "Settings2", tags: ["ERP", "CRM", "Dashboard"], order_index: 4 },
    { id: randomUUID(), item_type: "service", title: "الحوسبة السحابية", subtitle: "بنية تحتية آمنة", description: "نقل وإدارة بياناتك على السحابة بأمان وكفاءة عالية", icon: "Cloud", tags: ["AWS", "Azure", "DevOps"], order_index: 5 },
    { id: randomUUID(), item_type: "service", title: "تطبيقات الموبايل", subtitle: "iOS وAndroid", description: "تطبيقات موبايل احترافية لنظامي iOS وAndroid بتجربة مستخدم مميزة", icon: "Smartphone", tags: ["Flutter", "React Native", "Swift"], order_index: 6 },
  ];

  const projects = [
    { id: randomUUID(), item_type: "project", title: "بوت خدمة العملاء", subtitle: "ذكاء اصطناعي", description: "روبوت محادثة ذكي للرد على استفسارات العملاء على مدار الساعة بدقة عالية", icon: "Bot", tags: ["Python", "NLP", "WhatsApp API"], order_index: 1 },
    { id: randomUUID(), item_type: "project", title: "نظام إدارة المطاعم", subtitle: "نظام متكامل", description: "نظام شامل لإدارة الطلبات والمخزون والموظفين مع تقارير تفصيلية", icon: "UtensilsCrossed", tags: ["React", "Firebase", "Node.js"], order_index: 2 },
    { id: randomUUID(), item_type: "project", title: "منصة تعليمية ذكية", subtitle: "ذكاء اصطناعي", description: "منصة تعليمية تفاعلية مع ذكاء اصطناعي لتتبع تقدم الطلاب وتخصيص المحتوى", icon: "GraduationCap", tags: ["React", "Node.js", "AI"], order_index: 3 },
    { id: randomUUID(), item_type: "project", title: "تطبيق توصيل سريع", subtitle: "تطبيق موبايل", description: "تطبيق توصيل متكامل مع تتبع الطلبات لحظة بلحظة وواجهة سهلة الاستخدام", icon: "Truck", tags: ["Flutter", "Maps API", "Firebase"], order_index: 4 },
    { id: randomUUID(), item_type: "project", title: "منصة تجارة إلكترونية", subtitle: "متجر متكامل", description: "منصة تجارة إلكترونية متكاملة مع نظام دفع آمن وإدارة مخزون ذكية", icon: "ShoppingCart", tags: ["Next.js", "Stripe", "MongoDB"], order_index: 5 },
    { id: randomUUID(), item_type: "project", title: "لوحة تحليلات ذكية", subtitle: "BI Dashboard", description: "لوحة تحليلات بيانات متقدمة مع تقارير تفاعلية ونماذج تنبؤية بالذكاء الاصطناعي", icon: "BarChart3", tags: ["Python", "PowerBI", "ML"], order_index: 6 },
  ];

  const allItems = [...services, ...projects];
  for (const item of allItems) {
    await db.insert(pageItems).values({
      id: item.id,
      itemType: item.item_type as "service" | "project",
      title: item.title,
      subtitle: item.subtitle,
      description: item.description,
      icon: item.icon,
      tags: item.tags,
      orderIndex: item.order_index,
      isActive: true,
    });
  }

  console.log("✅ Page items seeded");
}
