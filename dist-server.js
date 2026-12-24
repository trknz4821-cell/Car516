// server.ts
import crypto from "crypto";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import JSZip from "jszip";

// src/data/radioStations.ts
var VERIFIED_RADIO_STATIONS = [
  // ===== SAUDI ARABIA (Official SBA & Verified Saudi Streams) =====
  {
    id: "sa-quran-sba",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    nameEn: "Saudi Quran Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "99.0 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksaquranradiolive/ksaquranradio/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0647\u064A\u0626\u0629 \u0627\u0644\u0625\u0630\u0627\u0639\u0629 \u0648\u0627\u0644\u062A\u0644\u0641\u0632\u064A\u0648\u0646 \u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629 \u2014 \u0627\u0644\u0631\u064A\u0627\u0636",
    descriptionEn: "Official Saudi Broadcasting Authority live feed \u2014 Riyadh",
    badgeColor: "#10B981",
    supportsIcy: false
  },
  {
    id: "sa-nida-al-islam",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0646\u062F\u0627\u0621 \u0627\u0644\u0625\u0633\u0644\u0627\u0645 \u2014 \u0645\u0643\u0629 \u0627\u0644\u0645\u0643\u0631\u0645\u0629",
    nameEn: "Nida Al Islam Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "93.0 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksanidaalislamradiolive/ksanidaalislamradio/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0631\u0633\u0645\u064A \u0645\u0646 \u0645\u0643\u0629 \u0627\u0644\u0645\u0643\u0631\u0645\u0629",
    descriptionEn: "Official live broadcast from Makkah",
    badgeColor: "#059669",
    supportsIcy: false
  },
  {
    id: "sa-riyadh-fm",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0631\u064A\u0627\u0636",
    nameEn: "Riyadh Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "91.5 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksariyadhradiolive/ksariyadhradio/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0625\u0630\u0627\u0639\u064A \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0631\u064A\u0627\u0636",
    descriptionEn: "Official Riyadh public radio stream",
    badgeColor: "#3B82F6",
    supportsIcy: false
  },
  {
    id: "sa-jeddah-fm",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u062C\u062F\u0629",
    nameEn: "Jeddah Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "96.2 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksajeddahradiolive/ksajeddahradio/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0625\u0630\u0627\u0639\u064A \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0645\u062F\u064A\u0646\u0629 \u062C\u062F\u0629",
    descriptionEn: "Official Jeddah public radio stream",
    badgeColor: "#0EA5E9",
    supportsIcy: false
  },
  {
    id: "sa-khuzama-fm",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u062E\u0632\u0627\u0645\u0649",
    nameEn: "Khuzama Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "95.3 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksakhuzamaradiolive/khuzama/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0645\u0648\u0633\u064A\u0642\u0649 \u0648\u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0633\u0639\u0648\u062F\u064A \u0627\u0644\u0623\u0635\u064A\u0644",
    descriptionEn: "Saudi heritage and classic radio",
    badgeColor: "#D97706",
    supportsIcy: false
  },
  {
    id: "sa-saudia-radio",
    nameAr: "\u0631\u0627\u062F\u064A\u0648 \u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629 (\u0625\u0646\u062C\u0644\u064A\u0632\u064A)",
    nameEn: "Saudia Radio (SBA)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "87.7 FM",
    streamUrl: "https://live.kwikmotion.com/sbrksasaudiaradiolive/ksasaudiaradio/chunks.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0647\u064A\u0626\u0629 \u0627\u0644\u0625\u0630\u0627\u0639\u0629 \u0648\u0627\u0644\u062A\u0644\u0641\u0632\u064A\u0648\u0646",
    descriptionEn: "Official English broadcast by SBA",
    badgeColor: "#6366F1",
    supportsIcy: false
  },
  {
    id: "sa-alarabiya-fm",
    nameAr: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629 FM",
    nameEn: "Al Arabiya FM",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://fm.alarabiya.net/fm/myStream/playlist.m3u8",
    format: "hls",
    descriptionAr: "\u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0648\u0627\u0644\u062A\u062D\u0644\u064A\u0644\u0627\u062A \u0639\u0644\u0649 \u0645\u062F\u0627\u0631 \u0627\u0644\u0633\u0627\u0639\u0629",
    descriptionEn: "24/7 news and current affairs",
    badgeColor: "#7C3AED",
    supportsIcy: false
  },
  {
    id: "sa-mbc-fm",
    nameAr: "MBC FM",
    nameEn: "MBC FM",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://radio-mbcfm.mbc.net/radio-mbcfm_1.m3u8",
    format: "hls",
    descriptionAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0623\u063A\u0627\u0646\u064A \u0627\u0644\u062E\u0644\u064A\u062C\u064A\u0629 \u0648\u0627\u0644\u0628\u0631\u0627\u0645\u062C \u0627\u0644\u064A\u0648\u0645\u064A\u0629",
    descriptionEn: "Saudi & Gulf entertainment radio",
    badgeColor: "#EC4899",
    supportsIcy: false
  },
  {
    id: "sa-panorama-fm",
    nameAr: "\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 FM",
    nameEn: "Panorama FM",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://radio-panoramafm.mbc.net/radio-panoramafm_1.m3u8",
    format: "hls",
    descriptionAr: "\u0645\u0646\u0648\u0639\u0627\u062A \u0648\u0628\u0631\u0627\u0645\u062C \u0639\u0631\u0628\u064A\u0629 \u062D\u062F\u064A\u062B\u0629",
    descriptionEn: "Contemporary Arabic hits & talk",
    badgeColor: "#F43F5E",
    supportsIcy: false
  },
  {
    id: "sa-ufm",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 UFM \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629",
    nameEn: "UFM 95.5 Sports",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    frequency: "95.5 FM",
    streamUrl: "https://stream.ufmradio.com:8003/;",
    format: "mp3",
    descriptionAr: "\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0631\u064A\u0627\u0636\u0629 \u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629 \u0648\u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629",
    descriptionEn: "Saudi & international sports radio",
    badgeColor: "#14B8A6",
    supportsIcy: true
  },
  {
    id: "sa-quran-mp3",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0645\u0643\u0629 \u0627\u0644\u0645\u0643\u0631\u0645\u0629 (MP3)",
    nameEn: "Holy Quran Makkah (MP3)",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://stream.radiojar.com/4wqre23fytzuv",
    format: "mp3",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0646 \u0627\u0644\u062D\u0631\u0645 \u0627\u0644\u0645\u0643\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    descriptionEn: "Live Makkah Holy Quran stream",
    badgeColor: "#10B981",
    supportsIcy: true
  },
  {
    id: "sa-tarteel",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u062A\u0631\u062A\u064A\u0644 \u2014 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645",
    nameEn: "Tarteel Quran Radio",
    category: "saudi",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://radio.trtel.vip/",
    format: "mp3",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0645\u0631\u062A\u0644\u0629 \u0639\u0644\u0649 \u0645\u062F\u0627\u0631 \u0627\u0644\u0633\u0627\u0639\u0629",
    descriptionEn: "Continuous Quran recitations",
    badgeColor: "#D4AF37",
    supportsIcy: true
  },
  // ===== QURAN STATIONS =====
  {
    id: "qr-sudais",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0639\u0628\u062F\u0627\u0644\u0631\u062D\u0645\u0646 \u0627\u0644\u0633\u062F\u064A\u0633",
    nameEn: "Quran \u2014 Abdulrahman Al-Sudais",
    category: "quran",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://radio.mp3islam.com/listen/sudais/radio.mp3",
    format: "aac",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0627\u0644\u0634\u064A\u062E \u0639\u0628\u062F\u0627\u0644\u0631\u062D\u0645\u0646 \u0627\u0644\u0633\u062F\u064A\u0633",
    descriptionEn: "Recitations by Sheikh Al-Sudais",
    badgeColor: "#10B981",
    supportsIcy: true
  },
  {
    id: "qr-shuraim",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0633\u0639\u0648\u062F \u0627\u0644\u0634\u0631\u064A\u0645",
    nameEn: "Quran \u2014 Saud Al-Shuraim",
    category: "quran",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://radio.mp3islam.com/listen/alshuraim/radio.mp3",
    format: "aac",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0627\u0644\u0634\u064A\u062E \u0633\u0639\u0648\u062F \u0627\u0644\u0634\u0631\u064A\u0645",
    descriptionEn: "Recitations by Sheikh Al-Shuraim",
    badgeColor: "#059669",
    supportsIcy: true
  },
  {
    id: "qr-dosari",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u064A\u0627\u0633\u0631 \u0627\u0644\u062F\u0648\u0633\u0631\u064A",
    nameEn: "Quran \u2014 Yasser Al-Dosari",
    category: "quran",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629",
    countryEn: "Saudi Arabia",
    streamUrl: "https://qurango.net/radio/yasser_aldosari",
    format: "mp3",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0627\u0644\u0634\u064A\u062E \u064A\u0627\u0633\u0631 \u0627\u0644\u062F\u0648\u0633\u0631\u064A",
    descriptionEn: "Recitations by Sheikh Al-Dosari",
    badgeColor: "#D4AF37",
    supportsIcy: true
  },
  {
    id: "qr-alafasi",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0645\u0634\u0627\u0631\u064A \u0627\u0644\u0639\u0641\u0627\u0633\u064A",
    nameEn: "Quran \u2014 Mishary Alafasy",
    category: "quran",
    countryAr: "\u0627\u0644\u0643\u0648\u064A\u062A",
    countryEn: "Kuwait",
    streamUrl: "https://qurango.net/radio/mishary_alafasi",
    format: "mp3",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0627\u0644\u0634\u064A\u062E \u0645\u0634\u0627\u0631\u064A \u0631\u0627\u0634\u062F \u0627\u0644\u0639\u0641\u0627\u0633\u064A",
    descriptionEn: "Recitations by Sheikh Alafasy",
    badgeColor: "#22C55E",
    supportsIcy: true
  },
  {
    id: "qr-hussary",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0645\u062D\u0645\u0648\u062F \u062E\u0644\u064A\u0644 \u0627\u0644\u062D\u0635\u0631\u064A",
    nameEn: "Quran \u2014 Mahmoud Al-Hussary",
    category: "quran",
    countryAr: "\u0645\u0635\u0631",
    countryEn: "Egypt",
    streamUrl: "https://qurango.net/radio/mahmoud_khalil_alhussary",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0645\u0635\u062D\u0641 \u0627\u0644\u0645\u0631\u062A\u0644 \u0628\u0631\u0648\u0627\u064A\u0629 \u062D\u0641\u0635 \u0639\u0646 \u0639\u0627\u0635\u0645",
    descriptionEn: "Recitations by Sheikh Al-Hussary",
    badgeColor: "#0D9488",
    supportsIcy: true
  },
  {
    id: "qr-minshawi",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0645\u062D\u0645\u062F \u0635\u062F\u064A\u0642 \u0627\u0644\u0645\u0646\u0634\u0627\u0648\u064A",
    nameEn: "Quran \u2014 Muhammad Al-Minshawi",
    category: "quran",
    countryAr: "\u0645\u0635\u0631",
    countryEn: "Egypt",
    streamUrl: "https://radio.mp3islam.com/listen/minshawi/radio.mp3",
    format: "aac",
    logoUrl: "https://radio.mp3islam.com/static/uploads/minshawi/album_art.1743893697.jpg",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u062E\u0627\u0634\u0639\u0629 \u0644\u0644\u0634\u064A\u062E \u0627\u0644\u0645\u0646\u0634\u0627\u0648\u064A",
    descriptionEn: "Recitations by Sheikh Al-Minshawi",
    badgeColor: "#16A34A",
    supportsIcy: true
  },
  {
    id: "qr-abdulbasit",
    nameAr: "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0639\u0628\u062F\u0627\u0644\u0628\u0627\u0633\u0637 \u0639\u0628\u062F\u0627\u0644\u0635\u0645\u062F",
    nameEn: "Quran \u2014 Abdulbasit Abdulsamad",
    category: "quran",
    countryAr: "\u0645\u0635\u0631",
    countryEn: "Egypt",
    streamUrl: "https://radio.mp3islam.com/listen/abdulbasit/radio.mp3",
    format: "aac",
    descriptionAr: "\u062A\u0644\u0627\u0648\u0627\u062A \u0627\u0644\u0634\u064A\u062E \u0639\u0628\u062F\u0627\u0644\u0628\u0627\u0633\u0637 \u0639\u0628\u062F\u0627\u0644\u0635\u0645\u062F",
    descriptionEn: "Recitations by Sheikh Abdulbasit",
    badgeColor: "#15803D",
    supportsIcy: true
  },
  {
    id: "qr-cairo",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0627\u0644\u0642\u0627\u0647\u0631\u0629",
    nameEn: "Quran Radio Cairo",
    category: "quran",
    countryAr: "\u0645\u0635\u0631",
    countryEn: "Egypt",
    streamUrl: "https://stream.radiojar.com/8s5u5tpdtwzuv",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u0628\u0627\u0644\u0642\u0627\u0647\u0631\u0629",
    descriptionEn: "Cairo Holy Quran Radio live",
    badgeColor: "#10B981",
    supportsIcy: true
  },
  {
    id: "qr-kuwait",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0627\u0644\u0643\u0648\u064A\u062A",
    nameEn: "Quran Radio Kuwait",
    category: "quran",
    countryAr: "\u0627\u0644\u0643\u0648\u064A\u062A",
    countryEn: "Kuwait",
    streamUrl: "https://radio.mp3islam.com/listen/quran_radio/radio.mp3",
    format: "aac",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u0628\u0627\u0644\u0643\u0648\u064A\u062A",
    descriptionEn: "Kuwait Holy Quran live radio",
    badgeColor: "#34D399",
    supportsIcy: true
  },
  {
    id: "qr-sharjah",
    nameAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u2014 \u0627\u0644\u0634\u0627\u0631\u0642\u0629",
    nameEn: "Quran Radio Sharjah",
    category: "quran",
    countryAr: "\u0627\u0644\u0625\u0645\u0627\u0631\u0627\u062A",
    countryEn: "UAE",
    streamUrl: "https://l3.itworkscdn.net/smcquranlive/quranradiolive/icecast.audio",
    format: "aac",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064A\u0645 \u0628\u0627\u0644\u0634\u0627\u0631\u0642\u0629",
    descriptionEn: "Sharjah Holy Quran live radio",
    badgeColor: "#047857",
    supportsIcy: true
  },
  // ===== NEWS STATIONS =====
  {
    id: "news-sky-ar",
    nameAr: "\u0633\u0643\u0627\u064A \u0646\u064A\u0648\u0632 \u0639\u0631\u0628\u064A\u0629 \u2014 \u0631\u0627\u062F\u064A\u0648",
    nameEn: "Sky News Arabia Radio",
    category: "news",
    countryAr: "\u0627\u0644\u0625\u0645\u0627\u0631\u0627\u062A",
    countryEn: "UAE",
    streamUrl: "https://stream.skynewsarabia.com/hls/sna.m3u8",
    format: "hls",
    descriptionAr: "\u0628\u062B \u0625\u062E\u0628\u0627\u0631\u064A \u0645\u0628\u0627\u0634\u0631 \u0645\u0646 \u0623\u0628\u0648\u0638\u0628\u064A",
    descriptionEn: "Live Arabic news stream from Abu Dhabi",
    badgeColor: "#DC2626",
    supportsIcy: false
  },
  {
    id: "news-bbc-ar",
    nameAr: "\u0628\u064A \u0628\u064A \u0633\u064A \u0639\u0631\u0628\u064A (BBC Arabic)",
    nameEn: "BBC Arabic Radio",
    category: "news",
    countryAr: "\u0628\u0631\u064A\u0637\u0627\u0646\u064A\u0627",
    countryEn: "UK",
    streamUrl: "https://stream.live.vc.bbcmedia.co.uk/bbc_arabic_radio",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0625\u062E\u0628\u0627\u0631\u064A \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0645\u0646 BBC \u0639\u0631\u0628\u064A",
    descriptionEn: "Live BBC Arabic audio broadcast",
    badgeColor: "#B91C1C",
    supportsIcy: true
  },
  {
    id: "news-mcd",
    nameAr: "\u0645\u0648\u0646\u062A \u0643\u0627\u0631\u0644\u0648 \u0627\u0644\u062F\u0648\u0644\u064A\u0629 (MCD)",
    nameEn: "Monte Carlo Doualiya",
    category: "news",
    countryAr: "\u0641\u0631\u0646\u0633\u0627",
    countryEn: "France",
    streamUrl: "https://montecarlodoualiya128k.ice.infomaniak.ch/mc-doualiya.mp3",
    format: "mp3",
    descriptionAr: "\u0623\u062E\u0628\u0627\u0631 \u0648\u062D\u0648\u0627\u0631\u0627\u062A \u0639\u0631\u0628\u064A\u0629 \u0648\u062F\u0648\u0644\u064A\u0629 \u0645\u0628\u0627\u0634\u0631\u0629",
    descriptionEn: "International Arabic news & culture",
    badgeColor: "#EF4444",
    supportsIcy: true
  },
  {
    id: "news-replay-ar",
    nameAr: "Replay News \u0627\u0644\u0639\u0631\u0628\u064A\u0629 (\u0643\u0644 5 \u062F\u0642\u0627\u0626\u0642)",
    nameEn: "Replay News Arabic",
    category: "news",
    countryAr: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629 / \u062F\u0648\u0644\u064A\u0629",
    countryEn: "Arabic News",
    streamUrl: "https://replaynewsar.ice.infomaniak.ch/replaynewsar-128.mp3",
    format: "mp3",
    logoUrl: "https://www.publicsante.com/BIENVENU/LOGO%20REPLAY%20NEWS-AR.png",
    descriptionAr: "\u0645\u0648\u062C\u0632 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0645\u062D\u062F\u062B \u0643\u0644 5 \u062F\u0642\u0627\u0626\u0642",
    descriptionEn: "5-minute rolling Arabic news bulletin",
    badgeColor: "#F97316",
    supportsIcy: true
  },
  {
    id: "news-alaraby",
    nameAr: "\u0631\u0627\u062F\u064A\u0648 \u0627\u0644\u0639\u0631\u0628\u064A",
    nameEn: "Al Araby Radio",
    category: "news",
    countryAr: "\u0642\u0637\u0631",
    countryEn: "Qatar",
    streamUrl: "https://l3.itworkscdn.net/alarabyradiolive/alarabyradio_audio/icecast.audio",
    format: "aac",
    descriptionAr: "\u0623\u062E\u0628\u0627\u0631 \u0648\u0628\u0631\u0627\u0645\u062C \u062D\u0648\u0627\u0631\u064A\u0629 \u0645\u0628\u0627\u0634\u0631\u0629",
    descriptionEn: "Arabic news and talk radio",
    badgeColor: "#E11D48",
    supportsIcy: true
  },
  // ===== ARAB STATIONS =====
  {
    id: "ar-hala-jo",
    nameAr: "\u0647\u0644\u0627 \u0625\u0641 \u0625\u0645 \u2014 \u0627\u0644\u0623\u0631\u062F\u0646",
    nameEn: "Radio Hala (Jordan)",
    category: "arab",
    countryAr: "\u0627\u0644\u0623\u0631\u062F\u0646",
    countryEn: "Jordan",
    streamUrl: "https://hala-alrayamedia.radioca.st/;",
    format: "mp3",
    logoUrl: "https://cdn-profiles.tunein.com/s183411/images/logog.jpg",
    descriptionAr: "\u0625\u0630\u0627\u0639\u0629 \u0647\u0644\u0627 \u0625\u0641 \u0625\u0645 \u0627\u0644\u0625\u062E\u0628\u0627\u0631\u064A\u0629 \u0648\u0627\u0644\u0645\u0646\u0648\u0639\u0629",
    descriptionEn: "Jordanian news & variety radio",
    badgeColor: "#0EA5E9",
    supportsIcy: true
  },
  {
    id: "ar-sumer-iq",
    nameAr: "\u0633\u0648\u0645\u0631 \u0625\u0641 \u0625\u0645 \u2014 \u0627\u0644\u0639\u0631\u0627\u0642",
    nameEn: "Sumer FM (Iraq)",
    category: "arab",
    countryAr: "\u0627\u0644\u0639\u0631\u0627\u0642",
    countryEn: "Iraq",
    streamUrl: "https://l3.itworkscdn.net/itwaudio/9012/stream",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0625\u0630\u0627\u0639\u0629 \u0633\u0648\u0645\u0631 \u0625\u0641 \u0625\u0645",
    descriptionEn: "Live Iraqi music & talk radio",
    badgeColor: "#2563EB",
    supportsIcy: true
  },
  {
    id: "ar-orient",
    nameAr: "\u0631\u0627\u062F\u064A\u0648 \u0627\u0644\u0634\u0631\u0642 (Radio Orient)",
    nameEn: "Radio Orient",
    category: "arab",
    countryAr: "\u0639\u0631\u0628\u064A / \u0641\u0631\u0646\u0633\u0627",
    countryEn: "Arab / France",
    streamUrl: "https://stream.rcs.revma.com/7hnrkawf4p8uv.mp3",
    format: "mp3",
    logoUrl: "https://cdn.instant.audio/images/logos/ecouterradioenligne-com/orient.png",
    descriptionAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0634\u0631\u0642 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0645\u0646 \u0628\u0627\u0631\u064A\u0633",
    descriptionEn: "Arabic cultural & news radio",
    badgeColor: "#8B5CF6",
    supportsIcy: true
  },
  {
    id: "ar-dz-ch1",
    nameAr: "\u0627\u0644\u0642\u0646\u0627\u0629 \u0627\u0644\u0623\u0648\u0644\u0649 \u2014 \u0627\u0644\u062C\u0632\u0627\u0626\u0631",
    nameEn: "Radio Algeria Chaine 1",
    category: "arab",
    countryAr: "\u0627\u0644\u062C\u0632\u0627\u0626\u0631",
    countryEn: "Algeria",
    streamUrl: "https://webradio1.tda.dz:8001/Chaine1_64K.mp3",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u062C\u0632\u0627\u0626\u0631\u064A\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u2014 \u0627\u0644\u0642\u0646\u0627\u0629 \u0627\u0644\u0623\u0648\u0644\u0649",
    descriptionEn: "Official Algerian national radio",
    badgeColor: "#16A34A",
    supportsIcy: true
  },
  // ===== INTERNATIONAL =====
  {
    id: "int-bbc-world",
    nameAr: "BBC World Service",
    nameEn: "BBC World Service",
    category: "international",
    countryAr: "\u0628\u0631\u064A\u0637\u0627\u0646\u064A\u0627",
    countryEn: "UK",
    streamUrl: "https://stream.live.vc.bbcmedia.co.uk/bbc_world_service",
    format: "mp3",
    descriptionAr: "\u0627\u0644\u0628\u062B \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0627\u0644\u0625\u062E\u0628\u0627\u0631\u064A \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629",
    descriptionEn: "Global English news & documentaries",
    badgeColor: "#991B1B",
    supportsIcy: true
  },
  {
    id: "int-rfi",
    nameAr: "RFI Monde (\u0641\u0631\u0646\u0633\u0627 \u0627\u0644\u062F\u0648\u0644\u064A\u0629)",
    nameEn: "RFI Monde",
    category: "international",
    countryAr: "\u0641\u0631\u0646\u0633\u0627",
    countryEn: "France",
    streamUrl: "https://rfimonde64k.ice.infomaniak.ch/rfimonde-64.mp3",
    format: "mp3",
    descriptionAr: "\u0631\u0627\u062F\u064A\u0648 \u0641\u0631\u0646\u0633\u0627 \u0627\u0644\u062F\u0648\u0644\u064A",
    descriptionEn: "Radio France Internationale live",
    badgeColor: "#2563EB",
    supportsIcy: true
  },
  {
    id: "int-talksport",
    nameAr: "talkSPORT UK",
    nameEn: "talkSPORT UK",
    category: "international",
    countryAr: "\u0628\u0631\u064A\u0637\u0627\u0646\u064A\u0627",
    countryEn: "UK",
    streamUrl: "https://radio.talksport.com/stream",
    format: "aac",
    descriptionAr: "\u0625\u0630\u0627\u0639\u0629 \u0627\u0644\u0631\u064A\u0627\u0636\u0629 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629 \u0648\u0627\u0644\u0628\u062B \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0644\u0645\u0628\u0627\u0631\u064A\u0627\u062A",
    descriptionEn: "Live UK & global sports commentary",
    badgeColor: "#EAB308",
    supportsIcy: true
  }
];
var ALLOWED_RADIO_HOSTS = new Set(
  VERIFIED_RADIO_STATIONS.map((s) => {
    try {
      return new URL(s.streamUrl).hostname.toLowerCase();
    } catch {
      return "";
    }
  }).filter(Boolean)
);

// src/utils/radioMeta.ts
var GENERIC_JUNK_NAMES = /* @__PURE__ */ new Set([
  "n/a",
  "na",
  "none",
  "unknown",
  "this is my server name",
  "mini2's broadcast",
  "default",
  "stream",
  "radio"
]);
function cleanIcyField(raw) {
  if (!raw) return "";
  const trimmed = raw.replace(/\0/g, "").trim();
  if (!trimmed) return "";
  if (GENERIC_JUNK_NAMES.has(trimmed.toLowerCase())) return "";
  return trimmed;
}
function parseIcyMetadataBlock(rawBlock) {
  if (!rawBlock) return "";
  const match = rawBlock.match(/StreamTitle='([^']*)'/i);
  if (!match) return "";
  return cleanIcyField(match[1]);
}
function repairUtf8Mojibake(input) {
  if (!input) return "";
  if (!/[ØÙÃÂÐÑ]/.test(input)) return input;
  try {
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code > 255) return input;
      bytes[i] = code;
    }
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return decoded || input;
  } catch {
    return input;
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var isProd = process.env.NODE_ENV === "production";
var APK_FILE_NAME = "DRIVE-OS.apk";
var APK_PATH = path.resolve(__dirname, "releases", APK_FILE_NAME);
var APK_DOWNLOAD_ROUTE = `/download/${APK_FILE_NAME}`;
var APK_META = {
  version: "1.4.0",
  versionCode: 5,
  packageName: "com.driveos.launcher",
  minAndroid: "Android 8.0 (API 26)+",
  targetAndroid: "Android 14 (API 34)"
};
var cachedApkKey = "";
var cachedApkResult = null;
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
function detectApkSigningBlockV2V3(buffer) {
  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i--) {
    if (buffer.readUInt32LE(i) === 101010256) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1 || eocdOffset + 20 > buffer.length) return false;
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (centralDirOffset < 32 || centralDirOffset > buffer.length) return false;
  const magic = buffer.subarray(centralDirOffset - 16, centralDirOffset).toString("ascii");
  if (magic !== "APK Sig Block 42") return false;
  const sizeFooter = buffer.readBigUInt64LE(centralDirOffset - 24);
  const blockStart = centralDirOffset - Number(sizeFooter) - 8;
  if (blockStart < 0 || blockStart + 8 > buffer.length) return false;
  const sizeHeader = buffer.readBigUInt64LE(blockStart);
  return sizeHeader === sizeFooter;
}
async function verifyLocalApk() {
  if (!fs.existsSync(APK_PATH)) {
    return {
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      downloadUrl: APK_DOWNLOAD_ROUTE,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: 0,
      sizeLabel: "0 B",
      sha256: "",
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed: false,
      signatureScheme: "",
      updatedAt: "",
      error: "APK file not found on server"
    };
  }
  const stat = fs.statSync(APK_PATH);
  const cacheKey = `${stat.size}:${stat.mtimeMs}`;
  if (cachedApkResult && cachedApkKey === cacheKey) {
    return cachedApkResult;
  }
  try {
    const buffer = fs.readFileSync(APK_PATH);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const zip = await JSZip.loadAsync(buffer);
    const hasManifest = Boolean(zip.file("AndroidManifest.xml"));
    const hasDex = Boolean(zip.file("classes.dex"));
    const hasResources = Boolean(zip.file("resources.arsc"));
    const hasV2V3Block = detectApkSigningBlockV2V3(buffer);
    const hasV1Cert = Object.keys(zip.files).some(
      (name) => /^META-INF\/.+\.(RSA|DSA|EC)$/i.test(name)
    );
    const signed = hasV2V3Block || hasV1Cert;
    const signatureScheme = hasV2V3Block ? "APK Signature Scheme v2/v3" : hasV1Cert ? "JAR Signature v1" : "";
    const verified = hasManifest && hasDex && hasResources && signed && stat.size > 0;
    const result = {
      available: stat.size > 0,
      verified,
      fileName: APK_FILE_NAME,
      downloadUrl: APK_DOWNLOAD_ROUTE,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256,
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed,
      signatureScheme,
      updatedAt: stat.mtime.toISOString(),
      ...verified ? {} : { error: "APK integrity or signature check failed" }
    };
    cachedApkKey = cacheKey;
    cachedApkResult = result;
    return result;
  } catch (error) {
    return {
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      downloadUrl: APK_DOWNLOAD_ROUTE,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256: "",
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed: false,
      signatureScheme: "",
      updatedAt: stat.mtime.toISOString(),
      error: error instanceof Error ? error.message : "Failed to inspect APK"
    };
  }
}
function mapWmoWeather(code) {
  if (code === 0) return { ar: "\u0635\u062D\u0648", en: "Clear sky" };
  if (code === 1 || code === 2) return { ar: "\u063A\u0627\u0626\u0645 \u062C\u0632\u0626\u064A\u0627\u064B", en: "Partly cloudy" };
  if (code === 3) return { ar: "\u063A\u0627\u0626\u0645", en: "Overcast" };
  if (code === 45 || code === 48) return { ar: "\u0636\u0628\u0627\u0628 / \u0639\u0627\u0644\u0642", en: "Fog / Mist" };
  if (code >= 51 && code <= 57) return { ar: "\u0631\u0630\u0627\u0630 \u062E\u0641\u064A\u0641", en: "Drizzle" };
  if (code >= 61 && code <= 65) return { ar: "\u0623\u0645\u0637\u0627\u0631", en: "Rain" };
  if (code >= 66 && code <= 67) return { ar: "\u0645\u0637\u0631 \u0645\u062A\u062C\u0645\u062F", en: "Freezing rain" };
  if (code >= 71 && code <= 77) return { ar: "\u062B\u0644\u0648\u062C", en: "Snow" };
  if (code >= 80 && code <= 82) return { ar: "\u0632\u062E\u0627\u062A \u0645\u0637\u0631", en: "Rain showers" };
  if (code >= 95) return { ar: "\u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062F\u064A\u0629", en: "Thunderstorm" };
  return { ar: "\u0645\u0633\u062A\u0642\u0631", en: "Fair" };
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "DRIVE OS API", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/weather", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: "Invalid coordinates" });
      return;
    }
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;
      const response = await fetch(url, { signal: AbortSignal.timeout(8e3) });
      if (!response.ok) {
        throw new Error(`Weather API responded with ${response.status}`);
      }
      const data = await response.json();
      const current = data.current || {};
      const code = Number(current.weather_code ?? 0);
      const labels = mapWmoWeather(code);
      res.json({
        temperatureC: Number(current.temperature_2m ?? 0),
        humidityPct: Number(current.relative_humidity_2m ?? 0),
        windKmh: Number(current.wind_speed_10m ?? 0),
        conditionCode: code,
        conditionAr: labels.ar,
        conditionEn: labels.en,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        isFallback: false
      });
    } catch (error) {
      res.status(502).json({
        error: "Weather service unavailable",
        detail: error instanceof Error ? error.message : "Network error"
      });
    }
  });
  app.get("/api/radio/meta", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "Invalid stream URL" });
      return;
    }
    if (parsed.protocol !== "https:" || !ALLOWED_RADIO_HOSTS.has(parsed.hostname.toLowerCase())) {
      res.status(403).json({ error: "Host not in verified radio allowlist" });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(parsed.toString(), {
        headers: {
          "User-Agent": "DRIVE-OS/1.4",
          "Icy-MetaData": "1"
        },
        signal: controller.signal
      });
      if (!response.ok) {
        res.json({ ok: false, stationName: "", streamTitle: "", genre: "", contentType: "", reachable: false });
        return;
      }
      const contentType = response.headers.get("content-type") || "";
      const rawIcyName = response.headers.get("icy-name");
      const rawIcyGenre = response.headers.get("icy-genre");
      const metaInt = Number(response.headers.get("icy-metaint") || 0);
      let streamTitle = "";
      if (metaInt > 0 && metaInt <= 131072 && response.body) {
        const reader = response.body.getReader();
        const chunks = [];
        let collected = 0;
        const maxNeeded = metaInt + 1 + 4080;
        while (collected < maxNeeded) {
          const { value, done } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          collected += value.byteLength;
          if (collected >= metaInt + 1) {
            const merged = Buffer.concat(chunks);
            const metaLen = merged[metaInt] * 16;
            if (metaLen === 0 || collected >= metaInt + 1 + metaLen) {
              if (metaLen > 0) {
                const rawMeta = merged.subarray(metaInt + 1, metaInt + 1 + metaLen).toString("utf8");
                streamTitle = repairUtf8Mojibake(parseIcyMetadataBlock(rawMeta));
              }
              break;
            }
          }
        }
        reader.cancel().catch(() => {
        });
      }
      const stationName = repairUtf8Mojibake(cleanIcyField(rawIcyName));
      const genre = repairUtf8Mojibake(cleanIcyField(rawIcyGenre));
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ok: true,
        reachable: true,
        contentType,
        stationName,
        streamTitle,
        genre,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch {
      res.json({ ok: false, stationName: "", streamTitle: "", genre: "", contentType: "", reachable: false });
    } finally {
      clearTimeout(timer);
    }
  });
  app.get("/api/apk-status", async (_req, res) => {
    const status = await verifyLocalApk();
    res.setHeader("Cache-Control", "no-store");
    res.json(status);
  });
  const serveSignedApk = async (_req, res) => {
    const status = await verifyLocalApk();
    if (!status.verified) {
      res.status(404).json({
        error: "Verified DRIVE-OS.apk is not currently available.",
        detail: status.error || "Integrity check failed"
      });
      return;
    }
    res.sendFile(
      APK_PATH,
      {
        acceptRanges: true,
        headers: {
          "Content-Type": "application/vnd.android.package-archive",
          "Content-Disposition": `attachment; filename="${APK_FILE_NAME}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "public, max-age=300"
        }
      },
      (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ error: "Failed to stream DRIVE-OS.apk" });
        }
      }
    );
  };
  app.get("/download/DRIVE-OS.apk", serveSignedApk);
  app.get("/api/download/DRIVE-OS.apk", serveSignedApk);
  const zipDeprecated = (_req, res) => {
    res.status(410).json({
      error: "ZIP download has been replaced with a direct signed APK.",
      downloadUrl: APK_DOWNLOAD_ROUTE
    });
  };
  app.get("/api/android-project.zip", zipDeprecated);
  app.post("/api/android-project.zip", zipDeprecated);
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build missing. Run npm run build.");
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DRIVE OS server listening on http://localhost:${PORT}`);
  });
}
startServer();
