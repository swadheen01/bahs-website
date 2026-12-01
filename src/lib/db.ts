import { supabaseAdmin as supabase } from "./supabaseServer";
import path from "path";

// ─── Notices ──────────────────────────────────────────────────────────────
export interface Notice {
  id: number;
  title: string;
  date: string;
  dateISO: string;
  type: string;
  fileUrl: string | null;
  isNew: boolean;
  addedBy?: string;
}

export const noticesDB = {
  getAll: async (): Promise<Notice[]> => {
    try {
      const { data, error } = await supabase
        .from('notices')
        .select('id, title, date, date_iso, type, file_url, is_new, added_by')
        .not('type', 'in', '("routine","routine_weekly","slider","gallery","staff","calendar","holiday","result","committee","school_info","testimonial_counter","former_staff")')
        .order('date_iso', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false });

      if (error) throw error;

      // Helper to parse dates robustly (handles ISO, English, and Bengali date formats)
      const parseNoticeTimestamp = (item: any): number => {
        if (item.date_iso) {
          const ts = new Date(item.date_iso).getTime();
          if (!isNaN(ts)) return ts;
        }
        if (item.date) {
          const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
          let str = String(item.date);
          bnDigits.forEach((d, i) => {
            str = str.replaceAll(d, String(i));
          });
          const bnMonths: Record<string, string> = {
            "জানুয়ারি": "Jan", "ফেব্রুয়ারি": "Feb", "মার্চ": "Mar", "এপ্রিল": "Apr",
            "মে": "May", "জুন": "Jun", "জুলাই": "Jul", "আগস্ট": "Aug",
            "সেপ্টেম্বর": "Sep", "অক্টোবর": "Oct", "নভেম্বর": "Nov", "ডিসেম্বর": "Dec"
          };
          Object.entries(bnMonths).forEach(([bn, en]) => {
            str = str.replace(bn, en);
          });
          const ts = new Date(str).getTime();
          if (!isNaN(ts)) return ts;
        }
        return Number(item.id) || 0;
      };

      const sorted = (data || []).sort((a: any, b: any) => {
        const timeDiff = parseNoticeTimestamp(b) - parseNoticeTimestamp(a);
        if (timeDiff !== 0) return timeDiff;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      });

      return sorted.map(n => ({
        id: n.id,
        title: n.title,
        date: n.date,
        dateISO: n.date_iso,
        type: n.type,
        fileUrl: n.file_url,
        isNew: n.is_new,
        addedBy: n.added_by
      }));
    } catch (e) {
      console.error("Error fetching notices:", e);
      try {
        const fs = await import("fs/promises");
        const filePath = path.join(process.cwd(), "src", "data", "notices.json");
        const fileData = await fs.readFile(filePath, "utf-8");
        return JSON.parse(fileData);
      } catch (err) {
        return [];
      }
    }
  },
  add: async (notice: Omit<Notice, "id"> & { id?: number }) => {
    const noticeId = notice.id || (Date.now() % 2147483647);
    const { data, error } = await supabase.from('notices').insert({
      id: noticeId,
      title: notice.title,
      date: String(notice.date || "").slice(0, 50),
      date_iso: notice.dateISO,
      type: notice.type,
      file_url: notice.fileUrl,
      is_new: notice.isNew,
      added_by: notice.addedBy ? String(notice.addedBy).slice(0, 250) : notice.addedBy
    }).select().single();
    if (error) throw error;
    return { ...data, dateISO: data.date_iso, fileUrl: data.file_url, isNew: data.is_new, addedBy: data.added_by };
  },
  update: async (id: number, data: Partial<Notice>) => {
    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.type !== undefined) updateData.type = data.type;
    // `/api/notices/<id>/file` (with or without `?f=...`) is only a display alias for an inline
    // attachment: keep the stored file, otherwise editing a notice would erase it.
    const isFileAlias = data.fileUrl?.split("?")[0] === `/api/notices/${id}/file`;
    if (data.fileUrl !== undefined && !isFileAlias) updateData.file_url = data.fileUrl;
    if (data.isNew !== undefined) updateData.is_new = data.isNew;
    if (Object.keys(updateData).length === 0) return;
    const { error } = await supabase.from('notices').update(updateData).eq('id', id);
    if (error) throw error;
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('notices').delete().eq('id', id);
    if (error) throw error;
  },
};

// ─── Teachers ─────────────────────────────────────────────────────────────
export interface Teacher {
  id: number;
  nameBengali: string;
  nameEnglish: string;
  designation: string;
  designationEn: string;
  subject: string;
  category: "management" | "faculty";
  photo: string;
  order: number;
  // Extended profile fields
  mpoIndex?: string;
  joiningDate?: string;
  birthDate?: string;
  email?: string;
  contactNo?: string;
  qualification?: string;
  experience?: string;
  interest?: string;
  presentAddress?: string;
  permanentAddress?: string;
  mainSubject?: string;
  courses?: string;
  hasPendingEdit?: boolean;
  pendingEditData?: any;
  pendingEditSubmittedBy?: string;
  pendingEditSubmittedAt?: string;
}

export const teachersDB = {
  getAll: async (): Promise<Teacher[]> => {
    const { data, error } = await supabase.from('teachers').select('*').order('sort_order', { ascending: true });
    if (error) throw error;
    return (data || []).map(t => ({
      id: t.id, nameBengali: t.name_bengali, nameEnglish: t.name_english, designation: t.designation, designationEn: t.designation_en, subject: t.subject, category: t.category, photo: t.photo, order: t.sort_order,
      mpoIndex: t.mpo_index, joiningDate: t.joining_date, birthDate: t.birth_date, email: t.email, contactNo: t.contact_no, qualification: t.qualification, experience: t.experience, interest: t.interest, presentAddress: t.present_address, permanentAddress: t.permanent_address,
      mainSubject: t.main_subject, courses: t.courses, hasPendingEdit: t.has_pending_edit, pendingEditData: t.pending_edit_data, pendingEditSubmittedBy: t.pending_edit_submitted_by, pendingEditSubmittedAt: t.pending_edit_submitted_at
    }));
  },
  add: async (teacher: Omit<Teacher, "id">) => {
    const { data, error } = await supabase.from('teachers').insert({
      name_bengali: teacher.nameBengali, name_english: teacher.nameEnglish, designation: teacher.designation, designation_en: teacher.designationEn, subject: teacher.subject, category: teacher.category, photo: teacher.photo, sort_order: teacher.order,
      mpo_index: teacher.mpoIndex, joining_date: teacher.joiningDate, birth_date: teacher.birthDate, email: teacher.email, contact_no: teacher.contactNo, qualification: teacher.qualification, experience: teacher.experience, interest: teacher.interest, present_address: teacher.presentAddress, permanent_address: teacher.permanentAddress,
      main_subject: teacher.mainSubject, courses: teacher.courses, has_pending_edit: teacher.hasPendingEdit, pending_edit_data: teacher.pendingEditData, pending_edit_submitted_by: teacher.pendingEditSubmittedBy, pending_edit_submitted_at: teacher.pendingEditSubmittedAt
    }).select().single();
    if (error) throw error;
    return { ...data, nameBengali: data.name_bengali, nameEnglish: data.name_english, designationEn: data.designation_en, order: data.sort_order };
  },
  update: async (id: number, data: Partial<Teacher>) => {
    const updateData: any = {};
    if (data.nameBengali !== undefined) updateData.name_bengali = data.nameBengali;
    if (data.nameEnglish !== undefined) updateData.name_english = data.nameEnglish;
    if (data.designation !== undefined) updateData.designation = data.designation;
    if (data.designationEn !== undefined) updateData.designation_en = data.designationEn;
    if (data.subject !== undefined) updateData.subject = data.subject;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.photo !== undefined) updateData.photo = data.photo;
    if (data.order !== undefined) updateData.sort_order = data.order;
    if (data.mpoIndex !== undefined) updateData.mpo_index = data.mpoIndex;
    if (data.joiningDate !== undefined) updateData.joining_date = data.joiningDate;
    if (data.birthDate !== undefined) updateData.birth_date = data.birthDate;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.contactNo !== undefined) updateData.contact_no = data.contactNo;
    if (data.qualification !== undefined) updateData.qualification = data.qualification;
    if (data.experience !== undefined) updateData.experience = data.experience;
    if (data.interest !== undefined) updateData.interest = data.interest;
    if (data.presentAddress !== undefined) updateData.present_address = data.presentAddress;
    if (data.permanentAddress !== undefined) updateData.permanent_address = data.permanentAddress;
    if (data.mainSubject !== undefined) updateData.main_subject = data.mainSubject;
    if (data.courses !== undefined) updateData.courses = data.courses;
    if (data.hasPendingEdit !== undefined) updateData.has_pending_edit = data.hasPendingEdit;
    if (data.pendingEditData !== undefined) updateData.pending_edit_data = data.pendingEditData;
    if (data.pendingEditSubmittedBy !== undefined) updateData.pending_edit_submitted_by = data.pendingEditSubmittedBy;
    if (data.pendingEditSubmittedAt !== undefined) updateData.pending_edit_submitted_at = data.pendingEditSubmittedAt;
    const { error } = await supabase.from('teachers').update(updateData).eq('id', id);
    if (error) throw error;
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('teachers').delete().eq('id', id);
    if (error) throw error;
  },
};

export const pendingTeacherEditsDB = {
  // Get count of teachers with pending edits
  getCount: async (): Promise<number> => {
    const { count, error } = await supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('has_pending_edit', true);
    if (error) throw error;
    return count || 0;
  },
  // Approve: apply pending_edit_data to teacher, clear pending
  approve: async (teacherId: number) => {
    const { data: teacher, error: fetchError } = await supabase.from('teachers').select('pending_edit_data').eq('id', teacherId).single();
    if (fetchError) throw fetchError;
    if (!teacher?.pending_edit_data) throw new Error('No pending edit');
    const edit = teacher.pending_edit_data;
    const updateData: any = { has_pending_edit: false, pending_edit_data: null, pending_edit_submitted_by: null, pending_edit_submitted_at: null };
    if (edit.nameEnglish !== undefined) updateData.name_english = edit.nameEnglish;
    if (edit.photo !== undefined) updateData.photo = edit.photo;
    if (edit.mpoIndex !== undefined) updateData.mpo_index = edit.mpoIndex;
    if (edit.joiningDate !== undefined) updateData.joining_date = edit.joiningDate;
    if (edit.birthDate !== undefined) updateData.birth_date = edit.birthDate;
    if (edit.email !== undefined) updateData.email = edit.email;
    if (edit.contactNo !== undefined) updateData.contact_no = edit.contactNo;
    if (edit.qualification !== undefined) updateData.qualification = edit.qualification;
    if (edit.experience !== undefined) updateData.experience = edit.experience;
    if (edit.mainSubject !== undefined) updateData.main_subject = edit.mainSubject;
    if (edit.courses !== undefined) updateData.courses = edit.courses;
    if (edit.presentAddress !== undefined) updateData.present_address = edit.presentAddress;
    if (edit.permanentAddress !== undefined) updateData.permanent_address = edit.permanentAddress;
    const { error: updateError } = await supabase.from('teachers').update(updateData).eq('id', teacherId);
    if (updateError) throw updateError;
  },
  // Reject: clear pending data without applying
  reject: async (teacherId: number) => {
    const { error } = await supabase.from('teachers').update({ has_pending_edit: false, pending_edit_data: null, pending_edit_submitted_by: null, pending_edit_submitted_at: null }).eq('id', teacherId);
    if (error) throw error;
  },
  // Submit edit (from teacher account)
  submit: async (teacherId: number, editData: any, submittedBy: string) => {
    const { error } = await supabase.from('teachers').update({
      has_pending_edit: true,
      pending_edit_data: editData,
      pending_edit_submitted_by: submittedBy,
      pending_edit_submitted_at: new Date().toISOString(),
    }).eq('id', teacherId);
    if (error) throw error;
  },
};


// ─── Staff ────────────────────────────────────────────────────────────────
export interface Staff {
  id: number;
  nameBengali: string;
  nameEnglish: string;
  designation: string;
  designationEn: string;
  phone?: string;
  photo?: string;
  order: number;
}

const staffJsonPath = path.join(process.cwd(), "src", "data", "staff.json");

async function readLocalStaff(): Promise<Staff[]> {
  try {
    const fs = await import("fs/promises");
    const content = await fs.readFile(staffJsonPath, "utf-8");
    return JSON.parse(content);
  } catch (e) {
    return [];
  }
}

async function writeLocalStaff(data: Staff[]) {
  try {
    const fs = await import("fs/promises");
    await fs.writeFile(staffJsonPath, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.error("Local staff write error:", e);
  }
}

function parseStaffRow(s: any): Staff {
  let titlePayload: any = null;
  try {
    if (typeof s.title === "string" && s.title.trim().startsWith("{")) {
      titlePayload = JSON.parse(s.title);
    }
  } catch {}

  let extra: any = {};
  if (titlePayload) {
    extra = titlePayload;
  } else {
    try {
      extra = JSON.parse(s.added_by || "{}");
    } catch {}
  }

  const legacyPhone = s.date_iso && !/^\d{4}-\d{2}-\d{2}$/.test(String(s.date_iso)) ? String(s.date_iso) : "";
  return {
    id: s.id,
    nameBengali: String(titlePayload?.nameBengali ?? s.title ?? ""),
    nameEnglish: String(extra.nameEnglish || ""),
    designation: String(titlePayload?.designation ?? s.date ?? ""),
    designationEn: String(extra.designationEn || ""),
    phone: extra.phone !== undefined ? String(extra.phone) : legacyPhone,
    photo: s.file_url || "",
    order: typeof extra.order === "number" ? extra.order : 0
  };
}

export const staffDB = {
  getAll: async (): Promise<Staff[]> => {
    try {
      const { data, error } = await supabase
        .from('notices')
        .select('*')
        .eq('type', 'staff')
        .order('id', { ascending: true });
      if (error) throw error;
      if (Array.isArray(data)) {
        return data.map(parseStaffRow).sort((a, b) => a.order - b.order);
      }
    } catch (e) {
      console.error("Supabase staff fetch error, falling back to local JSON:", e);
    }
    const local = await readLocalStaff();
    return local.sort((a, b) => a.order - b.order);
  },
  add: async (item: Omit<Staff, "id">): Promise<Staff> => {
    const local = await readLocalStaff();
    const todayISO = new Date().toISOString().split("T")[0];
    let newId = (Date.now() % 2000000000) + 1000000;
    const { data: existingRows } = await supabase.from('notices').select('id').eq('id', newId).limit(1);
    if (existingRows && existingRows.length > 0) {
      newId = newId >= 2147483646 ? 1850000100 : newId + 1;
    }
    const newStaff: Staff = {
      id: newId,
      nameBengali: item.nameBengali,
      nameEnglish: item.nameEnglish || "",
      designation: item.designation || "",
      designationEn: item.designationEn || "",
      phone: item.phone || "",
      photo: item.photo || "",
      order: typeof item.order === "number" ? item.order : local.length + 1
    };

    const payload = {
      nameBengali: newStaff.nameBengali,
      nameEnglish: newStaff.nameEnglish,
      designation: newStaff.designation,
      designationEn: newStaff.designationEn,
      phone: newStaff.phone,
      order: newStaff.order
    };

    const { error } = await supabase.from('notices').insert({
      id: newId,
      title: JSON.stringify(payload),
      date: String(newStaff.designation || "").slice(0, 50),
      date_iso: todayISO,
      file_url: newStaff.photo || "",
      type: 'staff',
      added_by: String(newStaff.nameEnglish || newStaff.nameBengali || "staff").slice(0, 250),
      is_new: false
    });
    if (error) throw error;

    local.push(newStaff);
    await writeLocalStaff(local);
    return newStaff;
  },
  update: async (id: number, data: Partial<Staff>) => {
    const todayISO = new Date().toISOString().split("T")[0];
    const { data: existingRow, error: findError } = await supabase
      .from('notices')
      .select('id, title, date, date_iso, file_url, added_by')
      .eq('id', id)
      .eq('type', 'staff')
      .maybeSingle();
    if (findError) throw findError;

    const prev = existingRow ? parseStaffRow(existingRow) : {
      id,
      nameBengali: "",
      nameEnglish: "",
      designation: "",
      designationEn: "",
      phone: "",
      photo: "",
      order: 0
    };

    const merged: Staff = {
      ...prev,
      ...data,
      id,
    };

    const updateData: any = {
      date_iso: todayISO,
      title: JSON.stringify({
        nameBengali: merged.nameBengali,
        nameEnglish: merged.nameEnglish,
        designation: merged.designation,
        designationEn: merged.designationEn,
        phone: merged.phone,
        order: merged.order,
      }),
      date: String(merged.designation || "").slice(0, 50),
      added_by: String(merged.nameEnglish || merged.nameBengali || "staff").slice(0, 250),
    };
    if (data.photo !== undefined) updateData.file_url = data.photo;

    const { error } = await supabase.from('notices').update(updateData).eq('id', id).eq('type', 'staff');
    if (error) throw error;

    const local = await readLocalStaff();
    const index = local.findIndex((s: Staff) => s.id === id);
    if (index !== -1) {
      local[index] = { ...local[index], ...data };
      await writeLocalStaff(local);
    }
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('notices').delete().eq('id', id).eq('type', 'staff');
    if (error) throw error;
    const local = await readLocalStaff();
    const filtered = local.filter((s: Staff) => s.id !== id);
    await writeLocalStaff(filtered);
  },
};


// ─── Alumni ───────────────────────────────────────────────────────────────
export interface Alumni {
  id: number;
  nameBengali: string;
  nameEnglish: string;
  institution: string;
  degree: string;
  photo: string;
  year: string | null;
}

export const alumniDB = {
  getAll: async (): Promise<Alumni[]> => {
    const { data, error } = await supabase.from('alumni').select('*').order('id', { ascending: false });
    if (error) throw error;
    return (data || []).map(a => ({
      id: a.id, nameBengali: a.name_bengali, nameEnglish: a.name_english, institution: a.institution, degree: a.degree, photo: a.photo, year: a.passing_year
    }));
  },
  add: async (alumni: Omit<Alumni, "id">) => {
    const { data, error } = await supabase.from('alumni').insert({
      name_bengali: alumni.nameBengali, name_english: alumni.nameEnglish, institution: alumni.institution, degree: alumni.degree, photo: alumni.photo, passing_year: alumni.year
    }).select().single();
    if (error) throw error;
    return { ...data, nameBengali: data.name_bengali, nameEnglish: data.name_english, year: data.passing_year };
  },
  update: async (id: number, data: Partial<Alumni>) => {
    const updateData: any = {};
    if (data.nameBengali !== undefined) updateData.name_bengali = data.nameBengali;
    if (data.nameEnglish !== undefined) updateData.name_english = data.nameEnglish;
    if (data.institution !== undefined) updateData.institution = data.institution;
    if (data.degree !== undefined) updateData.degree = data.degree;
    if (data.photo !== undefined) updateData.photo = data.photo;
    if (data.year !== undefined) updateData.passing_year = data.year;
    const { error } = await supabase.from('alumni').update(updateData).eq('id', id);
    if (error) throw error;
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('alumni').delete().eq('id', id);
    if (error) throw error;
  },
};

// ─── Gallery ──────────────────────────────────────────────────────────────
export interface GalleryPhoto {
  id: number;
  src: string;
  caption: string;
  category: string;
}

export const galleryDB = {
  getAll: async (): Promise<GalleryPhoto[]> => {
    try {
      const { data, error } = await supabase.from('notices').select('*').eq('type', 'gallery').order('id', { ascending: false });
      if (error) throw error;
      if (Array.isArray(data)) {
        return data.map((g: any) => ({
          id: g.id,
          src: g.file_url,
          caption: g.title,
          category: g.added_by || "campus"
        }));
      }
    } catch (e) {
      console.error("Supabase gallery fetch error, falling back to local JSON:", e);
    }
    try {
      const fs = await import("fs/promises");
      const p = await import("path");
      const content = await fs.readFile(p.join(process.cwd(), "src", "data", "gallery.json"), "utf-8");
      return JSON.parse(content);
    } catch (e) {
      return [];
    }
  },
  add: async (photo: Omit<GalleryPhoto, "id"> & { id?: number }) => {
    const photoId = photo.id || (Date.now() % 2147483647);
    const todayISO = new Date().toISOString().split("T")[0];
    const { data, error } = await supabase.from('notices').insert({
      id: photoId,
      title: photo.caption,
      file_url: photo.src,
      type: 'gallery',
      added_by: photo.category || 'campus',
      date: todayISO,
      date_iso: todayISO
    }).select().single();
    if (error) throw error;
    return {
      id: data.id,
      src: data.file_url,
      caption: data.title,
      category: data.added_by
    };
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('notices').delete().eq('id', id).eq('type', 'gallery');
    if (error) throw error;
  },
};

// ─── Users ────────────────────────────────────────────────────────────────
export interface User {
  id: number;
  name: string;
  username: string;
  passwordHash: string;
  role: "admin" | "teacher" | "student";
  teacherId?: number;
  class?: string;
  active: boolean;
  email?: string;
}

export const usersDB = {
  getAll: async (): Promise<User[]> => {
    const { data, error } = await supabase.from('users').select('*').order('id', { ascending: true });
    if (error) throw error;
    return (data || []).map(u => ({
      id: u.id,
      name: u.name,
      username: u.username,
      passwordHash: u.password_hash,
      role: u.role,
      teacherId: u.teacher_id,
      class: u.class,
      active: u.active,
      email: (u as any).email || (u.username.includes('@') ? u.username : undefined),
    }));
  },
  findByUsername: async (username: string): Promise<User | null> => {
    const norm = username.trim().toLowerCase();
    const { data } = await supabase
      .from('users')
      .select('*')
      .ilike('username', norm)
      .eq('active', true)
      .maybeSingle();

    if (data) {
      return {
        id: data.id,
        name: data.name,
        username: data.username,
        passwordHash: data.password_hash,
        role: data.role,
        teacherId: data.teacher_id,
        class: data.class,
        active: data.active,
        email: (data as any).email || (data.username.includes('@') ? data.username : undefined),
      };
    }

    // Try finding by email column if user entered an email
    if (norm.includes('@')) {
      try {
        const { data: byEmail } = await supabase
          .from('users')
          .select('*')
          .ilike('email', norm)
          .eq('active', true)
          .maybeSingle();

        if (byEmail) {
          return {
            id: byEmail.id,
            name: byEmail.name,
            username: byEmail.username,
            passwordHash: byEmail.password_hash,
            role: byEmail.role,
            teacherId: byEmail.teacher_id,
            class: byEmail.class,
            active: byEmail.active,
            email: (byEmail as any).email || byEmail.username,
          };
        }
      } catch (e) {
        // email column might not exist yet in schema
      }
    }

    return null;
  },
  add: async (user: Omit<User, "id">) => {
    const insertPayload: any = {
      name: user.name,
      username: user.username,
      password_hash: user.passwordHash,
      role: user.role,
      teacher_id: user.teacherId,
      class: user.class,
      active: user.active ?? true,
    };

    // If email is explicitly provided and differs from username, try writing it
    if (user.email) {
      insertPayload.email = user.email;
    }

    let result = await supabase.from('users').insert(insertPayload).select().single();

    // If insert failed due to column 'email' not existing, retry without it
    if (result.error && result.error.code === '42703') {
      delete insertPayload.email;
      result = await supabase.from('users').insert(insertPayload).select().single();
    }

    if (result.error) throw result.error;
    const data = result.data;
    return {
      ...data,
      passwordHash: data.password_hash,
      teacherId: data.teacher_id,
      class: data.class,
      email: (data as any).email || (data.username.includes('@') ? data.username : undefined),
    };
  },
  update: async (id: number, data: Partial<User>) => {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.teacherId !== undefined) updateData.teacher_id = data.teacherId;
    if (data.class !== undefined) updateData.class = data.class;
    if (data.active !== undefined) updateData.active = data.active;
    if (data.passwordHash !== undefined) updateData.password_hash = data.passwordHash;
    if (data.email !== undefined) updateData.email = data.email;

    let res = await supabase.from('users').update(updateData).eq('id', id);
    if (res.error && res.error.code === '42703') {
      delete updateData.email;
      res = await supabase.from('users').update(updateData).eq('id', id);
    }
    if (res.error) throw res.error;
  },
  updateRole: async (id: number, role: "admin" | "teacher" | "student") => {
    const { error } = await supabase.from('users').update({ role }).eq('id', id);
    if (error) throw error;
  },
  delete: async (id: number) => {
    const { error } = await supabase.from('users').update({ active: false }).eq('id', id);
    if (error) throw error;
  },
};

