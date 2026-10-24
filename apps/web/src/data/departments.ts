/**
 * EPU units offered in the /admin/users filters and forms. The API also returns the units
 * already stored on accounts (GET /api/v1/admin/users/departments); both lists are merged.
 */
export const DEPARTMENTS = [
  "Khoa Công nghệ thông tin",
  "Khoa Điện",
  "Khoa Kinh tế",
  "Khoa Cơ khí",
  "Khoa Tự động hóa",
  "Khoa Điện tử viễn thông",
  "Khoa Năng lượng",
  "Phòng Đào tạo",
  "Phòng CNTT",
  "Phòng Công tác sinh viên",
  "Phòng Quản lý Khoa học",
  "Trung tâm Khảo thí",
];

/** Known units first, then any extra unit found in the database, without duplicates. */
export function mergeDepartments(fromApi: string[]): string[] {
  const extra = fromApi.filter((d) => d && !DEPARTMENTS.includes(d)).sort((a, b) =>
    a.localeCompare(b, "vi")
  );
  return [...DEPARTMENTS, ...new Set(extra)];
}
