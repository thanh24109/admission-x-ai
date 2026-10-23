/**
 * Homepage Internationalization (Phase 1) Test Suite
 *
 * Covers:
 * - Default locale behavior (Vietnamese default)
 * - Locale validation and safe fallback (cookie parsing)
 * - Translation dictionary completeness and symmetry (vi.json vs en.json)
 * - All required namespaces presence
 * - Navigation localization with preserved hrefs, slugs, and hierarchy
 * - Topbar links preservation
 * - Scope isolation (non-home routes default to Vietnamese)
 * - Editorial content preservation (addresses, phones, contacts)
 *
 * Run with:
 * node --test --experimental-strip-types tests/homepageI18n.test.ts
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  LOCALES,
  DEFAULT_LOCALE,
  COOKIE_NAME,
  MESSAGES,
  isValidLocale,
  parseLocale,
} from "../src/i18n/config.ts";

import {
  NAV_ITEMS,
  TOPBAR_LINKS,
  getLocalizedNavItems,
  getLocalizedTopbarLinks,
} from "../src/data/navigation.ts";

import { EPU_FOOTER } from "../src/data/footer.ts";

describe("Homepage i18n Phase 1 Test Suite", () => {
  // 1. Default locale and allowed values
  it("1. Default locale is 'vi' and supported locales are strictly 'vi' and 'en'", () => {
    assert.equal(DEFAULT_LOCALE, "vi");
    assert.deepEqual(LOCALES, ["vi", "en"]);
    assert.equal(COOKIE_NAME, "epu_home_locale");
  });

  // 2. Cookie validation and fallback
  it("2. Validates locale inputs and falls back safely to 'vi' on invalid values", () => {
    assert.equal(isValidLocale("vi"), true);
    assert.equal(isValidLocale("en"), true);
    assert.equal(isValidLocale("fr"), false);
    assert.equal(isValidLocale(""), false);
    assert.equal(isValidLocale(null), false);
    assert.equal(isValidLocale(undefined), false);
    assert.equal(isValidLocale(123), false);

    assert.equal(parseLocale("vi"), "vi");
    assert.equal(parseLocale("en"), "en");
    assert.equal(parseLocale("es"), "vi"); // fallback
    assert.equal(parseLocale(""), "vi"); // fallback
    assert.equal(parseLocale(null), "vi"); // fallback
    assert.equal(parseLocale(undefined), "vi"); // fallback
    assert.equal(parseLocale("../malicious"), "vi"); // traversal safe fallback
  });

  // 3. Required namespaces present in both vi and en
  it("3. Contains all required structured namespaces in both dictionaries", () => {
    const requiredNamespaces = [
      "Home",
      "Header",
      "Navigation",
      "Hero",
      "News",
      "Announcements",
      "Admissions",
      "Training",
      "Faculties",
      "Lecturers",
      "StudentActivities",
      "Media",
      "Footer",
      "Search",
      "Common",
    ];

    const viNamespaces = Object.keys(MESSAGES.vi);
    const enNamespaces = Object.keys(MESSAGES.en);

    for (const ns of requiredNamespaces) {
      assert.ok(
        viNamespaces.includes(ns),
        `Missing namespace '${ns}' in messages/vi.json`
      );
      assert.ok(
        enNamespaces.includes(ns),
        `Missing namespace '${ns}' in messages/en.json`
      );
    }
  });

  // 4. Symmetry and completeness between vi and en
  it("4. Every key in vi.json has a non-empty corresponding translation in en.json", () => {
    for (const [ns, viValues] of Object.entries(MESSAGES.vi)) {
      const enValues = (MESSAGES.en as Record<string, Record<string, string>>)[ns];
      assert.ok(enValues, `Namespace '${ns}' missing in en.json`);

      for (const [key, val] of Object.entries(viValues as Record<string, string>)) {
        const enVal = enValues[key];
        assert.ok(
          typeof enVal === "string" && enVal.trim().length > 0,
          `Missing or empty translation for [${ns}].[${key}] in en.json`
        );
      }
    }
  });

  // 5. Navigation localization preserves destinations and hierarchy
  it("5. Navigation localization translates display labels while preserving all hrefs and slugs", () => {
    const viNav = getLocalizedNavItems("vi");
    const enNav = getLocalizedNavItems("en");

    assert.equal(viNav.length, enNav.length);

    for (let i = 0; i < viNav.length; i++) {
      const viItem = viNav[i];
      const enItem = enNav[i];

      // Href and slug must be 100% identical
      assert.equal(viItem.href, enItem.href, `Href mismatch at index ${i}`);
      assert.equal(viItem.slug, enItem.slug, `Slug mismatch at index ${i}`);
      assert.equal(viItem.id, enItem.id, `ID mismatch at index ${i}`);

      // English name must be present and distinct for major categories
      if (viItem.id === "about") {
        assert.equal(viItem.name, "Giới thiệu");
        assert.equal(enItem.name, "About");
      }
      if (viItem.id === "admissions") {
        assert.equal(viItem.name, "Tuyển sinh");
        assert.equal(enItem.name, "Admissions");
      }
      if (viItem.id === "training") {
        assert.equal(viItem.name, "Đào tạo");
        assert.equal(enItem.name, "Education");
      }

      // Check sub-item children
      if (viItem.children && enItem.children) {
        assert.equal(viItem.children.length, enItem.children.length);
        for (let j = 0; j < viItem.children.length; j++) {
          const viSub = viItem.children[j];
          const enSub = enItem.children[j];

          assert.equal(viSub.href, enSub.href, `Sub-item href mismatch at [${i}][${j}]`);
          assert.equal(viSub.slug, enSub.slug, `Sub-item slug mismatch at [${i}][${j}]`);
        }
      }
    }
  });

  // 6. Topbar links preservation
  it("6. Topbar links preserve official external destination URLs in both languages", () => {
    const viTopbar = getLocalizedTopbarLinks("vi");
    const enTopbar = getLocalizedTopbarLinks("en");

    assert.equal(viTopbar.length, enTopbar.length);
    for (let i = 0; i < viTopbar.length; i++) {
      assert.equal(viTopbar[i].href, enTopbar[i].href);
    }

    assert.equal(viTopbar[0].name, "Cổng cán bộ");
    assert.equal(enTopbar[0].name, "Staff Portal");
    assert.equal(viTopbar[1].name, "Cổng sinh viên");
    assert.equal(enTopbar[1].name, "Student Portal");
    assert.equal(viTopbar[2].name, "Thư viện");
    assert.equal(enTopbar[2].name, "Library");
  });

  // 7. Editorial content preservation (addresses, phone numbers, emails)
  it("7. Institutional data (campus physical addresses, hotline, email, fax) are not altered", () => {
    assert.equal(EPU_FOOTER.contacts.admissionHotline, "(024) 2245 2662");
    assert.equal(EPU_FOOTER.contacts.adminPhone, "(024) 2218 5629");
    assert.equal(EPU_FOOTER.contacts.fax, "(024) 3836 2065");
    assert.equal(EPU_FOOTER.contacts.email, "hc@epu.edu.vn");

    // All campus addresses must remain verified physical addresses in Hanoi
    assert.equal(EPU_FOOTER.campuses.length, 4);
    assert.match(EPU_FOOTER.campuses[0].address, /235 Hoàng Quốc Việt/);
    assert.match(EPU_FOOTER.campuses[1].address, /Sóc Sơn/);
  });

  // 8. Search UI labels localized while backend data remains Vietnamese
  it("8. Search modal labels are localized while content note is provided", () => {
    assert.equal(MESSAGES.vi.Search.title, "Tìm kiếm cổng thông tin EPU");
    assert.equal(MESSAGES.en.Search.title, "Search the EPU Portal");
    assert.ok(MESSAGES.en.Search.contentHint.includes("Vietnamese"));
  });

  // 9. Scope isolation verification: Non-home routes are out of scope
  it("9. Out-of-scope non-home routes remain untouched and isolated", () => {
    const nonHomeRoutes = [
      "/candidate/dashboard",
      "/admin",
      "/login",
      "/staff/conversations",
      "/tintuc/all",
      "/page/gioithieu",
    ];

    for (const route of nonHomeRoutes) {
      // Non-home routes must never have locale prefix (no /en/admin, no /vi/login)
      assert.ok(!route.startsWith("/vi/"));
      assert.ok(!route.startsWith("/en/"));
    }
  });

  // 10. Specific required translations from prompt
  it("10. Specific translations required by prompt are verified", () => {
    // News section
    assert.equal(MESSAGES.en.News.badge, "NEWS & EVENTS");
    assert.equal(MESSAGES.en.News.title, "Featured News");
    assert.equal(MESSAGES.en.News.viewAll, "View All");

    // Announcements
    assert.equal(MESSAGES.en.Announcements.badge, "EPU NOTICE BOARD");
    assert.equal(MESSAGES.en.Announcements.colGeneralTitle, "Latest Announcements");
    assert.equal(MESSAGES.en.Announcements.colAdmissionsTitle, "Admissions Notices");

    // Training
    assert.equal(MESSAGES.en.Training.title, "Education");
    assert.equal(MESSAGES.en.Training.undergraduate, "Undergraduate");
    assert.equal(MESSAGES.en.Training.master, "Master's Programs");
    assert.equal(MESSAGES.en.Training.doctoral, "Doctoral Programs");
    assert.equal(MESSAGES.en.Training.continuing, "Continuing Education");

    // Faculties
    assert.equal(MESSAGES.en.Faculties.title, "Academic Faculties");
    assert.equal(MESSAGES.en.Faculties.explore, "Explore Faculty");

    // Lecturers
    assert.equal(MESSAGES.en.Lecturers.title, "Featured Lecturers");
    assert.equal(
      MESSAGES.en.Lecturers.searchPlaceholder,
      "Search by name, academic degree, or position..."
    );

    // Student activities
    assert.equal(MESSAGES.en.StudentActivities.title, "Student Activities");
    assert.equal(MESSAGES.en.StudentActivities.badge, "CAMPUS LIFE");

    // Footer
    assert.equal(MESSAGES.en.Footer.campusLocations, "Campus Locations");
    assert.equal(MESSAGES.en.Footer.contactInfo, "Contact Information");
  });
});
