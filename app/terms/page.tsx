import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/jalanan/LegalPage";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  description: "Aturan akun, pesanan, pembayaran, dan pengiriman di toko Catchus.",
  alternates: { canonical: absoluteUrl("/terms") },
};

const SECTIONS: LegalSection[] = [
  {
    title: "Akun",
    content: (
      <ul>
        <li>Isi data yang benar dan jaga sandi kamu sendiri.</li>
        <li>Kalau akun kamu dipakai orang lain tanpa izin, segera kabari kami.</li>
        <li>Kalau kamu belum dewasa, minta izin orang tua atau wali dulu sebelum daftar atau belanja.</li>
      </ul>
    ),
  },
  {
    title: "Produk dan harga",
    content: (
      <ul>
        <li>Harga ditulis dalam rupiah dan belum termasuk ongkir. Ongkir muncul di checkout.</li>
        <li>Warna di foto bisa sedikit beda dari barang aslinya karena cahaya dan layar.</li>
        <li>Harga dan stok bisa berubah. Harga yang berlaku adalah harga waktu pesanan dibuat.</li>
      </ul>
    ),
  },
  {
    title: "Pesanan dan pembayaran",
    content: (
      <ul>
        <li>Bayar sesuai total pesanan ke tujuan yang tampil di halaman pembayaran, lalu unggah bukti bayarnya.</li>
        <li>Bayar dan unggah buktinya dalam 24 jam. Lewat dari itu pesanan batal otomatis dan stoknya dilepas lagi.</li>
        <li>Pembayaran dicek manual. Pesanan diproses setelah pembayarannya kami terima.</li>
        <li>Kalau bukti bayar ditolak, alasannya tampil di pesanan dan kamu bisa mengunggah ulang dalam 24 jam.</li>
        <li>Pesanan yang belum dibayar, stoknya habis, atau terindikasi penipuan bisa kami batalkan. Uang yang sudah kami terima untuk pesanan yang kami batalkan akan dikembalikan.</li>
        <li>Voucher berlaku sesuai syarat, batas waktu, dan kuotanya.</li>
      </ul>
    ),
  },
  {
    title: "Pengiriman",
    content: (
      <ul>
        <li>Paket dikirim ke alamat yang kamu pilih di checkout. Cek lagi sebelum membayar.</li>
        <li>Perkiraan waktu sampai berasal dari kurir dan bisa meleset.</li>
        <li>Nomor resi bisa dilihat di halaman Pesanan saya.</li>
      </ul>
    ),
  },
  {
    title: "Barang bermasalah",
    content: (
      <>
        <p>Kalau barang yang datang salah, cacat, atau rusak, hubungi kami dengan nomor pesanan dan foto barangnya. Kami cek dulu, lalu kabari penyelesaiannya.</p>
        <p>Aturan ini nggak mengurangi hak kamu sebagai konsumen menurut hukum Indonesia.</p>
      </>
    ),
  },
  {
    title: "Belanja lewat marketplace",
    content: (
      <p>Kalau kamu beli lewat marketplace seperti Shopee, pembayaran, pengiriman, dan pengembaliannya ikut aturan marketplace itu.</p>
    ),
  },
  {
    title: "Yang nggak boleh",
    content: (
      <ul>
        <li>Pakai data atau bukti bayar palsu.</li>
        <li>Merusak, membobol, atau membebani situs ini.</li>
        <li>Memakai nama, logo, desain, atau foto Catchus buat jualan tanpa izin tertulis.</li>
      </ul>
    ),
  },
  {
    title: "Lain-lain",
    content: (
      <>
        <p>Cara kami mengelola data kamu ada di <Link href="/privacy">Kebijakan Privasi</Link>.</p>
        <p>Syarat ini mengikuti hukum Indonesia. Kalau berubah, versi barunya kami pasang di halaman ini lengkap dengan tanggalnya. Pesanan lama tetap ikut syarat waktu pesanan itu dibuat.</p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Syarat"
      titleSize={[22, 34]}
      tag="baca dulu"
      updated="26 Desember 2026"
      intro="Ini aturan belanja di www.catchus.my.id. Dengan membuat akun atau memesan, kamu setuju sama syarat ini."
      sections={SECTIONS}
    />
  );
}
