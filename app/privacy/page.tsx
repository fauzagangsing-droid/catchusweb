import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/jalanan/LegalPage";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Data apa yang Catchus simpan, dipakai buat apa, dan cara menghapusnya.",
  alternates: { canonical: absoluteUrl("/privacy") },
};

const SECTIONS: LegalSection[] = [
  {
    title: "Data yang kami simpan",
    content: (
      <ul>
        <li><strong>Akun:</strong> nama, email, dan foto profil kalau kamu mengunggahnya. Sandi disimpan dalam bentuk teracak, jadi kami nggak bisa membacanya.</li>
        <li><strong>Alamat:</strong> nama penerima, nomor HP, dan alamat lengkap.</li>
        <li><strong>Pesanan:</strong> barang, ukuran, jumlah, total, kurir, nomor resi, dan statusnya.</li>
        <li><strong>Pembayaran:</strong> metode yang kamu pilih, bukti bayar yang kamu unggah, dan catatannya. Kami nggak pernah minta PIN, OTP, atau sandi bank.</li>
        <li><strong>Lainnya:</strong> isi keranjang, voucher yang dipakai, dan ulasan produk. Ulasan tampil tanpa nama kamu.</li>
        <li><strong>Data teknis:</strong> alamat IP, jenis browser, dan halaman yang dibuka. Penyedia server kami mencatatnya buat keamanan dan statistik.</li>
      </ul>
    ),
  },
  {
    title: "Masuk pakai Google",
    content: (
      <>
        <p>Kalau kamu masuk pakai Google, kami menerima nama, alamat email, dan link foto profil dari akun Google kamu.</p>
        <p>Data itu cuma dipakai buat membuat akun, memasukkan kamu ke akun itu, dan mengisi profil. Kami nggak menerima sandi Google, isi Gmail, kontak, atau file kamu. Data dari Google nggak kami jual dan nggak dipakai buat iklan.</p>
      </>
    ),
  },
  {
    title: "Dipakai buat apa",
    content: (
      <ul>
        <li>Memproses, mengirim, dan melacak pesanan.</li>
        <li>Menghitung ongkir dan mengecek pembayaran.</li>
        <li>Mengirim email akun, misalnya verifikasi dan ganti sandi.</li>
        <li>Menjawab pertanyaan dan menangani keluhan.</li>
        <li>Menjaga keamanan toko dan mencegah penipuan.</li>
      </ul>
    ),
  },
  {
    title: "Siapa yang ikut memproses",
    content: (
      <>
        <p>Kami nggak menjual data kamu. Data cuma dibagikan ke pihak yang dibutuhkan supaya toko ini jalan:</p>
        <ul>
          <li><strong>Supabase:</strong> menyimpan data akun, pesanan, dan file. Servernya ada di Australia.</li>
          <li><strong>Vercel dan Cloudflare:</strong> menjalankan dan mengamankan situs, serta menghitung jumlah kunjungan.</li>
          <li><strong>Google:</strong> cuma kalau kamu masuk pakai Google.</li>
          <li><strong>Layanan cek ongkir:</strong> menerima kode wilayah tujuan dan berat paket, tanpa nama atau nomor HP.</li>
          <li><strong>Kurir:</strong> menerima nama, nomor HP, dan alamat penerima.</li>
          <li><strong>Discord:</strong> kami pakai buat notifikasi pesanan ke tim kami. Isinya nama penerima, email, nomor pesanan, total, dan status pembayaran.</li>
        </ul>
        <p>Sebagian penyedia itu ada di luar Indonesia, jadi data kamu bisa diproses di sana. Kami juga bisa membuka data kalau diwajibkan hukum.</p>
      </>
    ),
  },
  {
    title: "Cookie",
    content: (
      <p>Kami pakai cookie supaya kamu tetap masuk dan proses ganti sandi aman. Kami nggak pakai cookie iklan. Kalau cookie dimatikan, kamu nggak bisa masuk atau belanja.</p>
    ),
  },
  {
    title: "Berapa lama disimpan",
    content: (
      <ul>
        <li>Data akun disimpan selama akunnya ada.</li>
        <li>Akun yang emailnya belum diverifikasi dihapus otomatis setelah sekitar 1 jam.</li>
        <li>Kalau akun dihapus, profil, foto profil, alamat tersimpan, keranjang, dan ulasan ikut terhapus.</li>
        <li>Data pesanan dan bukti bayar tetap kami simpan sebagai catatan transaksi, termasuk nama, email, dan alamat di pesanan itu.</li>
      </ul>
    ),
  },
  {
    title: "Hak kamu",
    content: (
      <>
        <p>Kamu bisa melihat dan mengubah profil, atau menghapus akun, langsung di halaman Akun. Alamat tersimpan bisa diatur di halaman checkout.</p>
        <p>Kamu juga bisa menghubungi kami buat minta salinan data, memperbaiki data yang salah, menghapus data, atau menarik persetujuan.</p>
        <p>Kalau kamu belum dewasa, minta izin orang tua atau wali dulu sebelum daftar.</p>
      </>
    ),
  },
  {
    title: "Perubahan",
    content: (
      <p>Kalau kebijakan ini berubah, versi barunya kami pasang di halaman ini lengkap dengan tanggalnya.</p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privasi"
      titleSize={[20, 29]}
      tag="data kamu"
      updated="26 Desember 2026"
      intro="Halaman ini menjelaskan data apa yang Catchus simpan waktu kamu pakai www.catchus.my.id, dipakai buat apa, dan cara menghapusnya."
      sections={SECTIONS}
    />
  );
}
