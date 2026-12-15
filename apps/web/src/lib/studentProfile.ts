/**
 * Own profile (/api/v1/me/profile) ↔ the student profile page.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 *
 * Name, account email and student code are set by an administrator; education level and
 * training type are fixed by the school (read-only). The student edits the rest, including
 * the personal email, which starts empty.
 */

export type ApiGender = "male" | "female" | "other";

export interface ApiProfile {
  email: string;
  full_name: string;
  role: string;
  code: string | null;
  phone: string | null;
  department: string | null;
  class_name: string | null;
  academic_year: string | null;
  /** ISO date, YYYY-MM-DD. */
  date_of_birth: string | null;
  gender: string | null;
  education_level: string;
  training_type: string;
  personal_email: string | null;
}

export type ProfileGender = "" | "Nam" | "Nữ" | "Khác";

/** What the page shows and edits; "" = not set. Dates are dd/mm/yyyy. */
export interface StudentProfile {
  fullName: string;
  studentCode: string;
  accountEmail: string;
  className: string;
  cohortYear: string;
  birthDate: string;
  gender: ProfileGender;
  faculty: string;
  phone: string;
  personalEmail: string;
  /** Fixed by the school, read-only. */
  educationLevel: string;
  trainingType: string;
}

export type EditableProfileField =
  | "className"
  | "cohortYear"
  | "birthDate"
  | "gender"
  | "faculty"
  | "phone"
  | "personalEmail";

export const EDITABLE_PROFILE_FIELDS: readonly EditableProfileField[] = [
  "className",
  "cohortYear",
  "birthDate",
  "gender",
  "faculty",
  "phone",
  "personalEmail",
];

export const PROFILE_GENDERS: readonly Exclude<ProfileGender, "">[] = ["Nam", "Nữ", "Khác"];

const FROM_API_GENDER: Record<ApiGender, ProfileGender> = { male: "Nam", female: "Nữ", other: "Khác" };
const TO_API_GENDER: Record<Exclude<ProfileGender, "">, ApiGender> = {
  Nam: "male",
  Nữ: "female",
  Khác: "other",
};

/** "2004-01-01" → "01/01/2004"; anything else → "". */
export function isoToDisplayDate(iso: string | null): string {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

/** "01/01/2004" → "2004-01-01"; "" → null; invalid → undefined. */
export function displayDateToIso(value: string): string | null | undefined {
  const text = value.trim();
  if (!text) return null;
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return undefined;
  const [, dd, mm, yyyy] = match;
  const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
  if (date.getUTCDate() !== Number(dd) || date.getUTCMonth() !== Number(mm) - 1) return undefined;
  return `${yyyy}-${mm}-${dd}`;
}

export function toStudentProfile(api: ApiProfile): StudentProfile {
  return {
    fullName: api.full_name ?? "",
    studentCode: api.code ?? "",
    accountEmail: api.email ?? "",
    className: api.class_name ?? "",
    cohortYear: api.academic_year ?? "",
    birthDate: isoToDisplayDate(api.date_of_birth),
    gender: FROM_API_GENDER[api.gender as ApiGender] ?? "",
    faculty: api.department ?? "",
    phone: api.phone ?? "",
    personalEmail: api.personal_email ?? "",
    educationLevel: api.education_level ?? "",
    trainingType: api.training_type ?? "",
  };
}

export type ProfileErrors = Partial<Record<EditableProfileField, string>>;

/** Vietnamese mobile number: 0xxxxxxxxx or +84xxxxxxxxx (spaces, dots, dashes allowed). */
const PHONE_REGEX = /^(0|\+84)\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateProfile(profile: StudentProfile): ProfileErrors {
  const errors: ProfileErrors = {};
  if (profile.birthDate.trim() && displayDateToIso(profile.birthDate) === undefined) {
    errors.birthDate = "Ngày sinh phải là ngày hợp lệ theo dạng dd/mm/yyyy.";
  }
  const phone = profile.phone.replace(/[\s.-]/g, "");
  if (phone && !PHONE_REGEX.test(phone)) {
    errors.phone = "Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84.";
  }
  const email = profile.personalEmail.trim();
  if (email && (!EMAIL_REGEX.test(email) || email.length > 320)) {
    errors.personalEmail = "Email chưa đúng định dạng (VD: ten@gmail.com).";
  }
  if (profile.className.length > 50) errors.className = "Tên lớp tối đa 50 ký tự.";
  if (profile.cohortYear.length > 20) errors.cohortYear = "Khóa học tối đa 20 ký tự.";
  if (profile.faculty.length > 200) errors.faculty = "Tên khoa tối đa 200 ký tự.";
  return errors;
}

/** PATCH body with only the changed fields ("" clears a field). Call after validateProfile. */
export function toProfilePatch(next: StudentProfile, original: StudentProfile): Record<string, string | null> {
  const patch: Record<string, string | null> = {};
  const text = (value: string) => value.trim() || null;
  if (next.className.trim() !== original.className) patch.class_name = text(next.className);
  if (next.cohortYear.trim() !== original.cohortYear) patch.academic_year = text(next.cohortYear);
  if (next.faculty.trim() !== original.faculty) patch.department = text(next.faculty);
  if (next.phone.trim() !== original.phone) patch.phone = text(next.phone);
  if (next.personalEmail.trim() !== original.personalEmail) {
    patch.personal_email = text(next.personalEmail);
  }
  if (next.birthDate.trim() !== original.birthDate) {
    patch.date_of_birth = displayDateToIso(next.birthDate) ?? null;
  }
  if (next.gender !== original.gender) patch.gender = next.gender ? TO_API_GENDER[next.gender] : null;
  return patch;
}

/** "Nguyễn Tuấn Anh" → "TA" (last two words), for the avatar. */
export function profileInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(-2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}
