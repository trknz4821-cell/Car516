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

// src/utils/weatherLogic.ts
function mapWmoCondition(code) {
  if (code === 0) return { ar: "\u0635\u062D\u0648", en: "Clear sky", category: "clear" };
  if (code === 1) return { ar: "\u0635\u062D\u0648 \u063A\u0627\u0644\u0628\u0627\u064B", en: "Mainly clear", category: "clear" };
  if (code === 2) return { ar: "\u063A\u0627\u0626\u0645 \u062C\u0632\u0626\u064A\u0627\u064B", en: "Partly cloudy", category: "partly-cloudy" };
  if (code === 3) return { ar: "\u063A\u0627\u0626\u0645", en: "Overcast", category: "cloudy" };
  if (code === 45 || code === 48) return { ar: "\u0636\u0628\u0627\u0628 / \u0639\u0627\u0644\u0642", en: "Fog / Mist", category: "fog" };
  if (code >= 51 && code <= 55) return { ar: "\u0631\u0630\u0627\u0630 \u0645\u0637\u0631\u064A", en: "Drizzle", category: "rain" };
  if (code === 56 || code === 57) return { ar: "\u0631\u0630\u0627\u0630 \u0645\u062A\u062C\u0645\u062F", en: "Freezing drizzle", category: "rain" };
  if (code === 61) return { ar: "\u0623\u0645\u0637\u0627\u0631 \u062E\u0641\u064A\u0641\u0629", en: "Light rain", category: "rain" };
  if (code === 63) return { ar: "\u0623\u0645\u0637\u0627\u0631 \u0645\u062A\u0648\u0633\u0637\u0629", en: "Moderate rain", category: "rain" };
  if (code === 65) return { ar: "\u0623\u0645\u0637\u0627\u0631 \u063A\u0632\u064A\u0631\u0629", en: "Heavy rain", category: "rain" };
  if (code === 66 || code === 67) return { ar: "\u0645\u0637\u0631 \u0645\u062A\u062C\u0645\u062F", en: "Freezing rain", category: "rain" };
  if (code >= 71 && code <= 77) return { ar: "\u062B\u0644\u0648\u062C", en: "Snow", category: "snow" };
  if (code === 80) return { ar: "\u0632\u062E\u0627\u062A \u0645\u0637\u0631 \u062E\u0641\u064A\u0641\u0629", en: "Light rain showers", category: "rain" };
  if (code === 81) return { ar: "\u0632\u062E\u0627\u062A \u0645\u0637\u0631 \u0645\u062A\u0648\u0633\u0637\u0629", en: "Rain showers", category: "rain" };
  if (code === 82) return { ar: "\u0632\u062E\u0627\u062A \u0645\u0637\u0631 \u063A\u0632\u064A\u0631\u0629", en: "Heavy rain showers", category: "rain" };
  if (code === 85 || code === 86) return { ar: "\u0632\u062E\u0627\u062A \u062B\u0644\u062C\u064A\u0629", en: "Snow showers", category: "snow" };
  if (code === 95) return { ar: "\u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062F\u064A\u0629", en: "Thunderstorm", category: "storm" };
  if (code === 96 || code === 99) {
    return { ar: "\u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062F\u064A\u0629 \u0645\u0639 \u0628\u064E\u0631\u064E\u062F", en: "Thunderstorm with hail", category: "storm" };
  }
  return { ar: "\u0645\u0633\u062A\u0642\u0631", en: "Fair", category: "clear" };
}
function isPrecipitationWmoCode(code) {
  return code >= 51 && code <= 67 || code >= 80 && code <= 82 || code >= 95;
}
function analyzeRainAndAlerts(params) {
  const { conditionCode, precipitationMm, rainMm, showersMm, windKmh, hourly } = params;
  const totalCurrentMm = Math.max(precipitationMm || 0, (rainMm || 0) + (showersMm || 0));
  const codeIsRain = isPrecipitationWmoCode(conditionCode);
  const isStormNow = conditionCode >= 95;
  const isRainingNow = totalCurrentMm >= 0.05 || codeIsRain;
  let rainSeverity;
  if (isStormNow) {
    rainSeverity = "storm";
  } else if (isRainingNow) {
    if (totalCurrentMm >= 5 || conditionCode === 65 || conditionCode === 82) {
      rainSeverity = "heavy";
    } else if (totalCurrentMm >= 1.5 || conditionCode === 63 || conditionCode === 81) {
      rainSeverity = "moderate";
    } else {
      rainSeverity = "light";
    }
  }
  let expectedSlot;
  let maxUpcomingMm = 0;
  let maxUpcomingProb = 0;
  let hasUpcomingStorm = false;
  for (const h of hourly.slice(0, 24)) {
    const slotRain = h.precipitationMm >= 0.2 || isPrecipitationWmoCode(h.conditionCode);
    const slotHighProb = h.rainProbabilityPct >= 35;
    if (h.conditionCode >= 95) hasUpcomingStorm = true;
    if (h.precipitationMm > maxUpcomingMm) maxUpcomingMm = h.precipitationMm;
    if (h.rainProbabilityPct > maxUpcomingProb) maxUpcomingProb = h.rainProbabilityPct;
    if (!expectedSlot && (slotRain || slotHighProb)) {
      expectedSlot = h;
    }
  }
  let weatherAlert = null;
  if (isStormNow) {
    weatherAlert = {
      level: "warning",
      titleAr: "\u062A\u0646\u0628\u064A\u0647 \u062C\u0648\u064A: \u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062F\u064A\u0629 \u0627\u0644\u0622\u0646",
      titleEn: "Weather Warning: Thunderstorm Now",
      detailAr: "\u064A\u064F\u0646\u0635\u062D \u0628\u062A\u0648\u062E\u0651\u064A \u0627\u0644\u062D\u0630\u0631 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0642\u064A\u0627\u062F\u0629 \u0648\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u0633\u0631\u0639\u0629 \u0648\u062A\u062C\u0646\u0651\u0628 \u0645\u062C\u0627\u0631\u064A \u0627\u0644\u0633\u064A\u0648\u0644.",
      detailEn: "Drive carefully, reduce speed, and avoid flood channels."
    };
  } else if (rainSeverity === "heavy") {
    weatherAlert = {
      level: "warning",
      titleAr: "\u062A\u0646\u0628\u064A\u0647 \u062C\u0648\u064A: \u0623\u0645\u0637\u0627\u0631 \u063A\u0632\u064A\u0631\u0629 \u0627\u0644\u0622\u0646",
      titleEn: "Weather Warning: Heavy Rain Now",
      detailAr: `\u0647\u0637\u0648\u0644 \u063A\u0632\u064A\u0631 (${totalCurrentMm.toFixed(1)} \u0645\u0645) \u2014 \u064A\u0631\u062C\u0649 \u0627\u0644\u062D\u0630\u0631 \u0645\u0646 \u0627\u0646\u062E\u0641\u0627\u0636 \u0627\u0644\u0631\u0624\u064A\u0629 \u0648\u0627\u0646\u0632\u0644\u0627\u0642 \u0627\u0644\u0637\u0631\u064A\u0642.`,
      detailEn: `Heavy precipitation (${totalCurrentMm.toFixed(1)} mm) \u2014 watch for reduced visibility and wet roads.`
    };
  } else if (windKmh >= 50) {
    weatherAlert = {
      level: "warning",
      titleAr: "\u062A\u0646\u0628\u064A\u0647 \u062C\u0648\u064A: \u0631\u064A\u0627\u062D \u0646\u0634\u0637\u0629 \u0642\u0648\u064A\u0629",
      titleEn: "Weather Warning: Strong Winds",
      detailAr: `\u0633\u0631\u0639\u0629 \u0627\u0644\u0631\u064A\u0627\u062D \u0627\u0644\u062D\u0627\u0644\u064A\u0629 ${Math.round(windKmh)} \u0643\u0645/\u0633 \u2014 \u0642\u062F \u062A\u064F\u0624\u062B\u0631 \u0639\u0644\u0649 \u062B\u0628\u0627\u062A \u0627\u0644\u0645\u0631\u0643\u0628\u0629 \u0648\u0645\u062F\u0649 \u0627\u0644\u0631\u0624\u064A\u0629.`,
      detailEn: `Current wind speed ${Math.round(windKmh)} km/h \u2014 may affect stability and visibility.`
    };
  } else if (hasUpcomingStorm || maxUpcomingMm >= 6) {
    weatherAlert = {
      level: "watch",
      titleAr: hasUpcomingStorm ? "\u062A\u0646\u0628\u064A\u0647 \u0627\u0633\u062A\u0628\u0627\u0642\u064A: \u0627\u062D\u062A\u0645\u0627\u0644\u064A\u0629 \u0639\u0648\u0627\u0635\u0641 \u0631\u0639\u062F\u064A\u0629" : "\u062A\u0646\u0628\u064A\u0647 \u0627\u0633\u062A\u0628\u0627\u0642\u064A: \u0623\u0645\u0637\u0627\u0631 \u0645\u062A\u0648\u0633\u0637\u0629 \u0625\u0644\u0649 \u063A\u0632\u064A\u0631\u0629 \u0645\u062A\u0648\u0642\u0639\u0629",
      titleEn: hasUpcomingStorm ? "Weather Watch: Thunderstorms Possible" : "Weather Watch: Heavy Rain Possible",
      detailAr: expectedSlot ? `\u0628\u062F\u0627\u064A\u0629 \u0645\u062A\u0648\u0642\u0639\u0629 \u0642\u0631\u0627\u0628\u0629 ${formatHourLabel(expectedSlot.timeIso)} (\u0630\u0631\u0648\u0629 \u0627\u0644\u0647\u0637\u0648\u0644 \u062D\u062A\u0649 ${maxUpcomingMm.toFixed(1)} \u0645\u0645/\u0633).` : `\u062A\u0648\u0642\u0639\u0627\u062A \u0628\u0647\u0637\u0648\u0644 \u064A\u0635\u0644 \u0625\u0644\u0649 ${maxUpcomingMm.toFixed(1)} \u0645\u0645 \u062E\u0644\u0627\u0644 \u0627\u0644\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0642\u0627\u062F\u0645\u0629.`,
      detailEn: expectedSlot ? `Expected around ${formatHourLabel(expectedSlot.timeIso)} (up to ${maxUpcomingMm.toFixed(1)} mm/h).` : `Up to ${maxUpcomingMm.toFixed(1)} mm expected in coming hours.`
    };
  }
  if (isRainingNow) {
    return {
      rainState: "now",
      rainSeverity,
      expectedRainTimeIso: expectedSlot?.timeIso,
      expectedRainProbabilityPct: expectedSlot?.rainProbabilityPct ?? (maxUpcomingProb || void 0),
      expectedRainMm: Number(totalCurrentMm.toFixed(1)),
      weatherAlert
    };
  }
  if (expectedSlot) {
    return {
      rainState: "expected",
      rainSeverity: expectedSlot.conditionCode >= 95 ? "storm" : expectedSlot.precipitationMm >= 4 ? "heavy" : expectedSlot.precipitationMm >= 1.5 ? "moderate" : "light",
      expectedRainTimeIso: expectedSlot.timeIso,
      expectedRainProbabilityPct: expectedSlot.rainProbabilityPct,
      expectedRainMm: Number(Math.max(expectedSlot.precipitationMm, 0).toFixed(1)),
      weatherAlert
    };
  }
  return {
    rainState: "none",
    weatherAlert
  };
}
function formatHourLabel(timeIso) {
  const match = /T(\d{2}:\d{2})/.exec(timeIso);
  if (match) return match[1];
  const d = new Date(timeIso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function buildWeatherFromOpenMeteo(raw, cityName, latitude, longitude) {
  const current = raw.current || {};
  const hourlyRaw = raw.hourly || {};
  const dailyRaw = raw.daily || {};
  const tz = typeof raw.timezone === "string" ? raw.timezone : void 0;
  const code = Number(current.weather_code ?? 0);
  const labels = mapWmoCondition(code);
  const currentTimeStr = typeof current.time === "string" ? current.time : "";
  const precipitationMm = Number(current.precipitation ?? 0);
  const rainMm = Number(current.rain ?? 0);
  const showersMm = Number(current.showers ?? 0);
  const windKmh = Number(current.wind_speed_10m ?? 0);
  const hTimes = Array.isArray(hourlyRaw.time) ? hourlyRaw.time : [];
  const hTemps = Array.isArray(hourlyRaw.temperature_2m) ? hourlyRaw.temperature_2m : [];
  const hProbs = Array.isArray(hourlyRaw.precipitation_probability) ? hourlyRaw.precipitation_probability : [];
  const hPrecip = Array.isArray(hourlyRaw.precipitation) ? hourlyRaw.precipitation : [];
  const hCodes = Array.isArray(hourlyRaw.weather_code) ? hourlyRaw.weather_code : [];
  const hIsDay = Array.isArray(hourlyRaw.is_day) ? hourlyRaw.is_day : [];
  let startIdx = 0;
  if (currentTimeStr) {
    const hourPrefix = currentTimeStr.slice(0, 13);
    const found = hTimes.findIndex((t) => typeof t === "string" && t.slice(0, 13) >= hourPrefix);
    if (found >= 0) startIdx = found + 1;
  }
  const hourly = [];
  for (let i = startIdx; i < hTimes.length && hourly.length < 24; i += 1) {
    const hCode = Number(hCodes[i] ?? 0);
    const hLabel = mapWmoCondition(hCode);
    hourly.push({
      timeIso: String(hTimes[i]),
      label: formatHourLabel(String(hTimes[i])),
      temperatureC: Number(hTemps[i] ?? 0),
      rainProbabilityPct: Math.round(Number(hProbs[i] ?? 0)),
      precipitationMm: Number(Number(hPrecip[i] ?? 0).toFixed(1)),
      conditionCode: hCode,
      conditionAr: hLabel.ar,
      conditionEn: hLabel.en,
      isDay: Number(hIsDay[i] ?? 1) === 1
    });
  }
  const dTimes = Array.isArray(dailyRaw.time) ? dailyRaw.time : [];
  const dMax = Array.isArray(dailyRaw.temperature_2m_max) ? dailyRaw.temperature_2m_max : [];
  const dMin = Array.isArray(dailyRaw.temperature_2m_min) ? dailyRaw.temperature_2m_min : [];
  const dProb = Array.isArray(dailyRaw.precipitation_probability_max) ? dailyRaw.precipitation_probability_max : [];
  const dSum = Array.isArray(dailyRaw.precipitation_sum) ? dailyRaw.precipitation_sum : [];
  const dCode = Array.isArray(dailyRaw.weather_code) ? dailyRaw.weather_code : [];
  const daily = [];
  for (let i = 0; i < dTimes.length && daily.length < 7; i += 1) {
    const dc = Number(dCode[i] ?? 0);
    const dl = mapWmoCondition(dc);
    daily.push({
      dateIso: String(dTimes[i]),
      tempMaxC: Number(dMax[i] ?? 0),
      tempMinC: Number(dMin[i] ?? 0),
      rainProbabilityPct: Math.round(Number(dProb[i] ?? 0)),
      precipitationSumMm: Number(Number(dSum[i] ?? 0).toFixed(1)),
      conditionCode: dc,
      conditionAr: dl.ar,
      conditionEn: dl.en
    });
  }
  const rainAnalysis = analyzeRainAndAlerts({
    conditionCode: code,
    precipitationMm,
    rainMm,
    showersMm,
    windKmh,
    hourly
  });
  return {
    temperatureC: Number(current.temperature_2m ?? 0),
    apparentTemperatureC: Number(current.apparent_temperature ?? current.temperature_2m ?? 0),
    humidityPct: Number(current.relative_humidity_2m ?? 0),
    windKmh,
    isDay: Number(current.is_day ?? 1) === 1,
    precipitationMm: Number(precipitationMm.toFixed(1)),
    rainMm: Number(rainMm.toFixed(1)),
    showersMm: Number(showersMm.toFixed(1)),
    conditionCode: code,
    conditionAr: labels.ar,
    conditionEn: labels.en,
    rainState: rainAnalysis.rainState,
    rainSeverity: rainAnalysis.rainSeverity,
    expectedRainTimeIso: rainAnalysis.expectedRainTimeIso,
    expectedRainProbabilityPct: rainAnalysis.expectedRainProbabilityPct,
    expectedRainMm: rainAnalysis.expectedRainMm,
    weatherAlert: rainAnalysis.weatherAlert,
    hourly,
    daily,
    latitude,
    longitude,
    timezone: tz,
    source: "Open-Meteo (ECMWF/ICON)",
    cityName,
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    isFallback: false
  };
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var isProd = process.env.NODE_ENV === "production";
var RELEASES_DIR = path.resolve(__dirname, "releases");
var PRIVATE_DIR = path.resolve(__dirname, "private");
var APK_FILE_NAME = "DRIVE-OS.apk";
var RELEASES_APK_PATH = path.join(RELEASES_DIR, APK_FILE_NAME);
var PRIVATE_APK_PATH = path.join(PRIVATE_DIR, APK_FILE_NAME);
var APK_META = {
  version: "2.0.1",
  versionCode: 9,
  packageName: "com.driveos.launcher",
  minAndroid: "Android 5.0 (API 21)+",
  targetAndroid: "Android 14 (API 34)"
};
function resolveApkPath() {
  if (fs.existsSync(RELEASES_APK_PATH)) return RELEASES_APK_PATH;
  if (fs.existsSync(PRIVATE_APK_PATH)) return PRIVATE_APK_PATH;
  return null;
}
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
  const apkPath = resolveApkPath();
  if (!apkPath) {
    return {
      resolvedPath: null,
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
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
      downloadUrl: "/api/download/apk",
      directUrl: `/download/${APK_FILE_NAME}`,
      error: "APK file not found on server"
    };
  }
  const stat = fs.statSync(apkPath);
  const cacheKey = `${apkPath}:${stat.size}:${stat.mtimeMs}`;
  if (cachedApkResult && cachedApkKey === cacheKey) {
    return { ...cachedApkResult, resolvedPath: apkPath };
  }
  try {
    const buffer = fs.readFileSync(apkPath);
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
      downloadUrl: "/api/download/apk",
      directUrl: `/download/${APK_FILE_NAME}`,
      ...verified ? {} : { error: "APK integrity or signature check failed" }
    };
    cachedApkKey = cacheKey;
    cachedApkResult = result;
    return { ...result, resolvedPath: apkPath };
  } catch (error) {
    return {
      resolvedPath: apkPath,
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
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
      downloadUrl: "/api/download/apk",
      directUrl: `/download/${APK_FILE_NAME}`,
      error: error instanceof Error ? error.message : "Failed to inspect APK"
    };
  }
}
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}
var rateBuckets = /* @__PURE__ */ new Map();
function checkRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  if (rateBuckets.size > 2e3) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt < now) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "DRIVE OS API",
      version: APK_META.version,
      free: true,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/apk-status", async (_req, res) => {
    const { resolvedPath: _ignored, ...status } = await verifyLocalApk();
    res.setHeader("Cache-Control", "no-store");
    res.json(status);
  });
  const streamFreeApk = async (req, res) => {
    if (req.method !== "HEAD") {
      const ip = getClientIp(req);
      if (!checkRateLimit(`apk:${ip}`, 40, 6e4)) {
        res.status(429).json({
          error: "Too many download requests. Please try again in a minute."
        });
        return;
      }
    }
    const status = await verifyLocalApk();
    if (!status.verified || !status.resolvedPath) {
      res.status(404).json({
        error: status.error || "DRIVE-OS.apk is not available right now."
      });
      return;
    }
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${APK_FILE_NAME}"; filename*=UTF-8''${APK_FILE_NAME}`
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
    res.setHeader("X-APK-SHA256", status.sha256);
    res.setHeader("X-APK-Version", status.version);
    res.setHeader(
      "Access-Control-Expose-Headers",
      "Content-Disposition, Content-Length, X-APK-SHA256, X-APK-Version"
    );
    if (req.method === "HEAD") {
      res.setHeader("Content-Length", String(status.sizeBytes));
      res.status(200).end();
      return;
    }
    res.sendFile(
      status.resolvedPath,
      {
        acceptRanges: true,
        dotfiles: "ignore"
      },
      (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ error: "Failed to stream DRIVE-OS.apk" });
        }
      }
    );
  };
  for (const route of [
    "/api/download/apk",
    "/api/download/DRIVE-OS.apk",
    "/download/DRIVE-OS.apk",
    "/DRIVE-OS.apk"
  ]) {
    app.get(route, streamFreeApk);
    app.head(route, streamFreeApk);
  }
  const weatherCache = /* @__PURE__ */ new Map();
  const weatherInFlight = /* @__PURE__ */ new Map();
  const prayerCache = /* @__PURE__ */ new Map();
  const prayerInFlight = /* @__PURE__ */ new Map();
  app.get("/api/weather", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const cityName = typeof req.query.city === "string" ? req.query.city.trim().slice(0, 80) : "";
    const force = req.query.force === "1";
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: "Invalid coordinates" });
      return;
    }
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    if (!force) {
      const hit = weatherCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        res.json({ ...hit.payload, cityName });
        return;
      }
    }
    try {
      let pending = weatherInFlight.get(cacheKey);
      if (!pending || force) {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,showers,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,precipitation,rain,showers,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=auto`;
        pending = (async () => {
          const response = await fetch(url, { signal: AbortSignal.timeout(9e3) });
          if (!response.ok) throw new Error(`Weather API responded with ${response.status}`);
          const raw = await response.json();
          const payload2 = buildWeatherFromOpenMeteo(raw, cityName, lat, lon);
          weatherCache.set(cacheKey, { expiresAt: Date.now() + 5 * 6e4, payload: payload2 });
          if (weatherCache.size > 200) {
            const oldest = weatherCache.keys().next().value;
            if (oldest) weatherCache.delete(oldest);
          }
          return payload2;
        })().finally(() => {
          weatherInFlight.delete(cacheKey);
        });
        weatherInFlight.set(cacheKey, pending);
      }
      const payload = await pending;
      res.json({ ...payload, cityName });
    } catch (error) {
      res.status(502).json({
        error: "Weather service unavailable",
        detail: error instanceof Error ? error.message : "Network error"
      });
    }
  });
  app.get("/api/prayer-times", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const methodId = typeof req.query.method === "string" ? req.query.method.trim() : "umm_al_qura";
    const schoolParam = req.query.school === "hanafi" ? 1 : 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: "Invalid coordinates" });
      return;
    }
    const methodMap = {
      umm_al_qura: 4,
      mwl: 3,
      egyptian: 5,
      karachi: 1,
      isna: 2,
      gulf: 8
    };
    const aladhanMethod = methodMap[methodId] ?? 4;
    const rawDate = typeof req.query.date === "string" && /^\d{2}-\d{2}-\d{4}$/.test(req.query.date) ? req.query.date : (() => {
      const now = /* @__PURE__ */ new Date();
      return `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`;
    })();
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)},${rawDate},${aladhanMethod},${schoolParam}`;
    const hit = prayerCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      res.json(hit.payload);
      return;
    }
    try {
      let pending = prayerInFlight.get(cacheKey);
      if (!pending) {
        const url = `https://api.aladhan.com/v1/timings/${rawDate}?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&method=${aladhanMethod}&school=${schoolParam}`;
        pending = (async () => {
          const response = await fetch(url, { signal: AbortSignal.timeout(8e3) });
          if (!response.ok) throw new Error(`AlAdhan responded with ${response.status}`);
          const json = await response.json();
          const t = json?.data?.timings;
          if (!t || !t.Fajr || !t.Dhuhr || !t.Asr || !t.Maghrib || !t.Isha) {
            throw new Error("Incomplete prayer timings payload");
          }
          const cleanTime = (v) => (v || "").split(" ")[0].trim();
          const payload2 = {
            ok: true,
            source: "AlAdhan API",
            methodId: aladhanMethod,
            methodName: json?.data?.meta?.method?.name || "Umm Al-Qura University, Makkah",
            timezone: json?.data?.meta?.timezone || "Asia/Riyadh",
            date: rawDate,
            timings: {
              fajr: cleanTime(t.Fajr),
              sunrise: cleanTime(t.Sunrise),
              dhuhr: cleanTime(t.Dhuhr),
              asr: cleanTime(t.Asr),
              maghrib: cleanTime(t.Maghrib),
              isha: cleanTime(t.Isha)
            },
            fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          prayerCache.set(cacheKey, { expiresAt: Date.now() + 6 * 36e5, payload: payload2 });
          if (prayerCache.size > 300) {
            const oldest = prayerCache.keys().next().value;
            if (oldest) prayerCache.delete(oldest);
          }
          return payload2;
        })().finally(() => {
          prayerInFlight.delete(cacheKey);
        });
        prayerInFlight.set(cacheKey, pending);
      }
      const payload = await pending;
      res.json(payload);
    } catch (error) {
      res.status(502).json({
        error: "AlAdhan service unavailable",
        detail: error instanceof Error ? error.message : "Network error"
      });
    }
  });
  app.get("/api/geocode", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    const lang = req.query.lang === "en" ? "en" : "ar";
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${lang}&format=json`;
      const response = await fetch(url, { signal: AbortSignal.timeout(7e3) });
      if (!response.ok) throw new Error(`Geocoding responded with ${response.status}`);
      const json = await response.json();
      const results = (json.results || []).filter((r) => typeof r.latitude === "number" && typeof r.longitude === "number" && r.name).sort((a, b) => a.country_code === "SA" ? -1 : b.country_code === "SA" ? 1 : 0).map((r) => ({
        id: `geo_${r.id ?? `${r.latitude}_${r.longitude}`}`,
        nameAr: r.name,
        nameEn: r.name,
        regionAr: r.admin1 || "",
        regionEn: r.admin1 || "",
        countryAr: r.country_code === "SA" ? "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629" : r.country || "",
        countryEn: r.country || "",
        latitude: Number(r.latitude.toFixed(4)),
        longitude: Number(r.longitude.toFixed(4)),
        timezoneOffsetHours: 3
      }));
      res.json({ results });
    } catch {
      res.json({ results: [] });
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
        headers: { "User-Agent": "DRIVE-OS/2.0", "Icy-MetaData": "1" },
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
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ok: true,
        reachable: true,
        contentType,
        stationName: repairUtf8Mojibake(cleanIcyField(rawIcyName)),
        streamTitle,
        genre: repairUtf8Mojibake(cleanIcyField(rawIcyGenre)),
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch {
      res.json({ ok: false, stationName: "", streamTitle: "", genre: "", contentType: "", reachable: false });
    } finally {
      clearTimeout(timer);
    }
  });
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
    console.log(`DRIVE OS v${APK_META.version} server listening on http://localhost:${PORT}`);
  });
}
startServer();
