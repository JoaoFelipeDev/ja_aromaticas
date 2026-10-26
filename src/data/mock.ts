import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p3 from "@/assets/p3.jpg";
import p4 from "@/assets/p4.jpg";
import p5 from "@/assets/p5.jpg";
import hero1 from "@/assets/hero-1.jpg";
import life1 from "@/assets/life-1.jpg";
import life2 from "@/assets/life-2.jpg";

export const images = { p1, p2, p3, p4, p5, hero1, life1, life2 };

export type Product = {
  id: string;
  name: string;
  note: string;
  price: number;
  oldPrice?: number;
  badge?: "Novo" | "Mais vendido";
  rating: number;
  image: string;
  hoverImage: string;
  stock: number;
  category: "velas" | "difusores" | "home-spray" | "kits";
  scent?: "florais" | "amadeirados" | "citricos" | "gourmand" | "frescos";
  description: string;
  burnHours?: number;
};

export const scents = [
  { name: "Florais", slug: "florais", desc: "Delicados e românticos", icon: "Flower2" },
  { name: "Amadeirados", slug: "amadeirados", desc: "Profundos e acolhedores", icon: "Trees" },
  { name: "Cítricos", slug: "citricos", desc: "Vibrantes e luminosos", icon: "Citrus" },
  { name: "Gourmand", slug: "gourmand", desc: "Doces e envolventes", icon: "Cookie" },
  { name: "Frescos", slug: "frescos", desc: "Leves e revigorantes", icon: "Wind" },
] as const;

export const categories = [
  { name: "Velas", slug: "velas", image: p1 },
  { name: "Difusores", slug: "difusores", image: p3 },
  { name: "Home Spray", slug: "home-spray", image: p5 },
  { name: "Kits Presente", slug: "kits", image: p4 },
];

export const benefits = [
  { title: "Feito à mão", text: "Cada vela é vertida artesanalmente em pequenos lotes.", icon: "Hand" },
  { title: "Cera vegetal", text: "Cera de soja 100% natural, queima limpa e sem fuligem.", icon: "Leaf" },
  { title: "Pavio de algodão", text: "Chama estável, livre de chumbo e metais.", icon: "Flame" },
  { title: "Longa duração", text: "Até 40 horas de queima perfumando seu lar.", icon: "Hourglass" },
] as const;

export const testimonials = [
  { name: "Mariana L.", city: "São Paulo", text: "O aroma de Âmbar & Baunilha transformou minha sala. A embalagem é um presente por si só." },
  { name: "Carolina R.", city: "Belo Horizonte", text: "Comprei o kit para minha mãe e ela amou. Perfume delicado que dura muito." },
  { name: "Juliana M.", city: "Curitiba", text: "Sândalo Noir é sofisticado demais. Já é minha terceira compra!" },
  { name: "Beatriz S.", city: "Rio de Janeiro", text: "Queima perfeita, sem fumaça, e o cheiro preenche o ambiente inteiro." },
];

export const instagram = [life1, p2, p4, hero1, p3, life2];

export const navLinks = ["Velas", "Difusores", "Home Spray", "Kits", "Aromas", "Sobre"];

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
