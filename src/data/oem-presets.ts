import { MafRequest, OemProfile } from "@/types/oem";

export const DEFAULT_OEM_PROFILE: OemProfile = {
  id: "oem-preset-cctv",
  legalName: "VajraVision Surveillance Systems Pvt Ltd",
  websiteUrl: "https://vajravision.in",
  headquarters: "Pune, Maharashtra",
  miiClass: "Class-I",
  certifications: ["STQC", "ISO 9001", "ISO 27001", "TEC/MTCTE"],
  products: [
    {
      id: "prod-vv-1",
      modelName: "VV-ANPR-4MP-PRO",
      category: "CCTV & Surveillance",
      keySpecs: [
        "4MP Outdoor ANPR Bullet IP Camera",
        "60fps",
        "IR 60m",
        "IP67",
        "IK10",
        "ONVIF Profile S/G/T",
        "STQC Certified",
      ],
      miiLocalContentPct: 68,
      warrantyYears: 3,
      source: "preset",
    },
    {
      id: "prod-vv-2",
      modelName: "VV-PTZ-36X-ULTRA",
      category: "CCTV & Surveillance",
      keySpecs: [
        "4MP 36x Optical Zoom PTZ Camera",
        "Auto-tracking",
        "PoE++",
        "NEMA 4X",
        "VMS Integration",
      ],
      miiLocalContentPct: 64,
      warrantyYears: 3,
      source: "preset",
    },
    {
      id: "prod-vv-3",
      modelName: "VV-BIO-L1-AADH",
      category: "IT Infra & Endpoints",
      keySpecs: [
        "UIDAI STQC L1 Biometric Fingerprint Scanner",
        "RD Service",
        "USB Type-C/A",
        "Thin Client Compatible",
      ],
      miiLocalContentPct: 72,
      warrantyYears: 3,
      source: "preset",
    },
  ],
};

export const OEM_PRESETS: {
  key: string;
  label: string;
  description: string;
  profile: OemProfile;
}[] = [
  {
    key: "cctv-oem",
    label: "Make-in-India CCTV & ANPR OEM",
    description:
      "Class-I STQC-certified IP CCTV, ANPR, PTZ & UIDAI L1 biometric OEM.",
    profile: DEFAULT_OEM_PROFILE,
  },
  {
    key: "cyber-oem",
    label: "Enterprise Cybersecurity & NGFW OEM",
    description:
      "Next-Gen Firewalls (NGFW), SD-WAN, EDR & SIEM security appliances.",
    profile: {
      id: "oem-preset-cyber",
      legalName: "RakshaWall CyberTech Pvt Ltd",
      websiteUrl: "https://rakshawall.in",
      headquarters: "Bengaluru, Karnataka",
      miiClass: "Class-I",
      certifications: ["ISO 9001", "ISO 27001", "TEC/MTCTE"],
      products: [
        {
          id: "prod-rw-1",
          modelName: "RW-NGFW-40G-HA",
          category: "Cybersecurity/NGFW",
          keySpecs: [
            "40 Gbps Threat Throughput NGFW",
            "High Availability",
            "SSL Inspection",
            "ICSA / NSS",
            "5-Yr UTM",
          ],
          miiLocalContentPct: 58,
          warrantyYears: 5,
          source: "preset",
        },
        {
          id: "prod-rw-2",
          modelName: "RW-SDWAN-EDGE-200",
          category: "Networking Switches",
          keySpecs: [
            "Branch SD-WAN Edge Security",
            "Dual LTE/Fiber Failover",
            "Zero-Touch Provisioning",
          ],
          miiLocalContentPct: 55,
          warrantyYears: 5,
          source: "preset",
        },
        {
          id: "prod-rw-3",
          modelName: "RW-SIEM-SOAR-5K",
          category: "Cloud/SIEM",
          keySpecs: [
            "Enterprise SIEM & SOAR 5000 EPS",
            "MITRE ATT&CK EDR Telemetry",
            "365-day Hot Log Retention",
          ],
          miiLocalContentPct: 80,
          warrantyYears: 3,
          source: "preset",
        },
      ],
    },
  },
  {
    key: "network-oem",
    label: "Core Networking & Switching OEM",
    description:
      "Wi-Fi 6 APs, L2/L3 PoE+ switches, ToR 100GbE fabric & HCI servers.",
    profile: {
      id: "oem-preset-network",
      legalName: "SetuNet Core Switching Ltd",
      websiteUrl: "https://setunet.in",
      headquarters: "Hyderabad, Telangana",
      miiClass: "Class-I",
      certifications: ["ISO 9001", "ISO 27001", "TEC/MTCTE"],
      products: [
        {
          id: "prod-sn-1",
          modelName: "SN-WIFI6-AX3000",
          category: "Networking Switches",
          keySpecs: [
            "Indoor Wi-Fi 6 Dual-Band Access Point",
            "802.11ax",
            "WPA3",
            "Controller Managed",
          ],
          miiLocalContentPct: 62,
          warrantyYears: 3,
          source: "preset",
        },
        {
          id: "prod-sn-2",
          modelName: "SN-POE24-SFP10G",
          category: "Networking Switches",
          keySpecs: [
            "24-Port L2 Managed PoE+ Switch",
            "370W PoE Budget",
            "10G SFP+ Uplinks",
            "Cat6 LAN Compatible",
          ],
          miiLocalContentPct: 60,
          warrantyYears: 3,
          source: "preset",
        },
        {
          id: "prod-sn-3",
          modelName: "SN-HCI-NVME-100G",
          category: "Servers & Storage",
          keySpecs: [
            "All-NVMe Hyperconverged HCI Compute Nodes",
            "25/100GbE ToR Leaf/Spine Switching",
            "Dual Xeon/EPYC",
          ],
          miiLocalContentPct: 54,
          warrantyYears: 5,
          source: "preset",
        },
      ],
    },
  },
];

export const INITIAL_MAF_REQUESTS: MafRequest[] = [
  {
    id: "maf-seed-1",
    partnerSiName: "KavachNet Innovations Pvt Ltd (DPIIT Startup)",
    tenderId: "tnd-04",
    tenderNumber: "GEM/2026/B/5502314",
    tenderTitle:
      "Smart City Phase-II IP CCTV, ANPR Cameras & Command Center Integration",
    department: "Pimpri-Chinchwad Smart City Limited (Govt. of Maharashtra)",
    productsCovered: ["VV-ANPR-4MP-PRO", "VV-PTZ-36X-ULTRA"],
    status: "Approved",
    updatedDate: "2026-12-13",
    notes: "STQC test reports & Class-I local content declaration verified.",
  },
  {
    id: "maf-seed-2",
    partnerSiName: "SurakshaGrid Systems LLP (Udyam Micro MSE)",
    tenderId: "tnd-08",
    tenderNumber: "STATE/MH/2026/UDD-719",
    tenderTitle:
      "Municipal e-Office Thin Clients, Aadhaar Biometric Scanners & Smart Cards",
    department: "Directorate of Municipal Administration, Govt. of Maharashtra",
    productsCovered: ["VV-BIO-L1-AADH"],
    status: "Requested",
    updatedDate: "2026-12-14",
    notes: "Awaiting final quantity split before signing tender-specific MAF.",
  },
];
