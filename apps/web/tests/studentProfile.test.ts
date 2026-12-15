import test from "node:test";
import assert from "node:assert/strict";
import {
  displayDateToIso,
  isoToDisplayDate,
  profileInitials,
  toProfilePatch,
  toStudentProfile,
  validateProfile,
} from "../src/lib/studentProfile.ts";
import type { ApiProfile } from "../src/lib/studentProfile.ts";
import { createProfileService } from "../src/services/profileService.ts";

const API: ApiProfile = {
  email: "sv@epu.edu.vn",
  full_name: "Nguyễn Tuấn Anh",
  role: "STUDENT",
  code: "SV001",
  phone: "0123456789",
  department: "Khoa Công nghệ thông tin",
  class_name: "D17CNPM1",
  academic_year: "2022-2027",
  date_of_birth: "2004-01-01",
  gender: "male",
  education_level: "Đại học",
  training_type: "Chính quy",
  personal_email: null,
};

test("toStudentProfile fills stored fields and leaves the missing ones empty", () => {
  const profile = toStudentProfile(API);
  assert.equal(profile.studentCode, "SV001");
  assert.equal(profile.birthDate, "01/01/2004");
  assert.equal(profile.gender, "Nam");
  assert.equal(profile.cohortYear, "2022-2027");
  assert.equal(profile.educationLevel, "Đại học");
  assert.equal(profile.trainingType, "Chính quy");
  assert.equal(profile.personalEmail, "");
  assert.ok(!("major" in profile));
  const empty = toStudentProfile({ ...API, phone: null, gender: null, date_of_birth: null });
  assert.equal(empty.phone, "");
  assert.equal(empty.gender, "");
  assert.equal(empty.birthDate, "");
});

test("dates convert both ways and reject impossible days", () => {
  assert.equal(isoToDisplayDate("2004-08-15"), "15/08/2004");
  assert.equal(displayDateToIso("15/08/2004"), "2004-08-15");
  assert.equal(displayDateToIso(""), null);
  assert.equal(displayDateToIso("31/02/2004"), undefined);
  assert.equal(displayDateToIso("2004-08-15"), undefined);
});

test("validateProfile checks phone and birth date", () => {
  const profile = toStudentProfile(API);
  assert.deepEqual(validateProfile(profile), {});
  assert.ok(validateProfile({ ...profile, phone: "12345" }).phone);
  assert.ok(validateProfile({ ...profile, birthDate: "1/1/2004" }).birthDate);
  assert.ok(validateProfile({ ...profile, personalEmail: "abc" }).personalEmail);
  assert.deepEqual(validateProfile({ ...profile, personalEmail: "an@gmail.com" }), {});
  assert.deepEqual(validateProfile({ ...profile, phone: "", birthDate: "" }), {});
});

test("toProfilePatch sends only changed fields, empty means clear", () => {
  const original = toStudentProfile(API);
  assert.deepEqual(toProfilePatch(original, original), {});
  assert.deepEqual(
    toProfilePatch({ ...original, gender: "Nữ", phone: "", birthDate: "15/08/2004" }, original),
    { gender: "female", phone: null, date_of_birth: "2004-08-15" }
  );
  assert.deepEqual(toProfilePatch({ ...original, personalEmail: " an@gmail.com " }, original), {
    personal_email: "an@gmail.com",
  });
});

test("profileInitials uses the last two words", () => {
  assert.equal(profileInitials("Nguyễn Tuấn Anh"), "TA");
  assert.equal(profileInitials("An"), "A");
});

test("profile service skips the request when nothing changed and PATCHes the diff", async () => {
  const calls: { path: string; init?: RequestInit }[] = [];
  const service = createProfileService(async (path, init) => {
    calls.push({ path, init });
    const body = init?.body ? { ...API, ...JSON.parse(String(init.body)) } : API;
    return new Response(JSON.stringify(body), { status: 200 });
  });
  const profile = await service.getProfile();
  assert.equal(await service.updateProfile(profile, profile), profile);
  assert.equal(calls.length, 1);
  const updated = await service.updateProfile(profile, { ...profile, className: "D18CNPM2" });
  assert.equal(updated.className, "D18CNPM2");
  assert.equal(calls[1].init?.method, "PATCH");
  assert.equal(calls[1].path, "/api/v1/me/profile");
});
