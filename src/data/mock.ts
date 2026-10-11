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
};

export const products: Product[] = [
  { id: "ambar", name: "Vela Âmbar & Baunilha", note: "Âmbar quente, baunilha, fava tonka", price: 129, badge: "Mais vendido", rating: 5, image: hero1, hoverImage: p1 },
  { id: "algodao", name: "Vela Flor de Algodão", note: "Algodão, almíscar branco, íris", price: 119, badge: "Novo", rating: 5, image: p2, hoverImage: life1 },
  { id: "sandalo", name: "Vela Sândalo Noir", note: "Sândalo, couro, pimenta rosa", price: 149, rating: 4, image: p5, hoverImage: hero1 },
  { id: "fig", name: "Vela Fig & Cedro", note: "Figo verde, cedro, folhas", price: 139, rating: 5, image: p1, hoverImage: life2 },
  { id: "lavanda", name: "Vela Lavanda do Campo", note: "Lavanda, alecrim, camomila", price: 109, rating: 5, image: life1, hoverImage: p2 },
  { id: "citrus", name: "Vela Citrus Verbena", note: "Verbena, limão siciliano, bergamota", price: 99, badge: "Novo", rating: 4, image: p5, hoverImage: life1 },
  { id: "lotus", name: "Difusor de Ambiente Lótus", note: "Flor de lótus, chá branco", price: 159, rating: 5, image: p3, hoverImage: p5 },
  { id: "linho", name: "Home Spray Linho Fresco", note: "Linho limpo, algodão, brisa", price: 79, rating: 4, image: p3, hoverImage: life2 },
  { id: "kit", name: "Kit Presente Essencial", note: "3 mini velas + caixa presente", price: 249, oldPrice: 299, badge: "Mais vendido", rating: 5, image: p4, hoverImage: p2 },
];

export const scents = [
  { name: "Florais", desc: "Delicados e românticos", icon: "Flower2" },
  { name: "Amadeirados", desc: "Profundos e acolhedores", icon: "Trees" },
  { name: "Cítricos", desc: "Vibrantes e luminosos", icon: "Citrus" },
  { name: "Gourmand", desc: "Doces e envolventes", icon: "Cookie" },
  { name: "Frescos", desc: "Leves e revigorantes", icon: "Wind" },
] as const;

export const categories = [
  { name: "Velas", image: p1 },
  { name: "Difusores", image: p3 },
  { name: "Home Spray", image: p5 },
  { name: "Kits Presente", image: p4 },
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
