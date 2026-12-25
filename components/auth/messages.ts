import { UNVERIFIED_EMAIL_MESSAGE } from "@/lib/customer-auth";

/** Texts that the auth helpers and the account APIs give in English. */
const TRANSLATIONS: Record<string, string> = {
  [UNVERIFIED_EMAIL_MESSAGE]:
    "Email ini belum diverifikasi.\n\nLink verifikasi baru sudah dikirim. Buka link itu dulu, baru masuk lagi.",
  "Password must be at least 8 characters.": "Sandi minimal 8 karakter.",
  "Include both uppercase and lowercase letters.": "Sandi harus ada huruf besar dan huruf kecil.",
  "Include at least one number.": "Sandi harus ada angkanya.",
  "Include at least one special character.": "Sandi harus ada simbolnya, misalnya ! atau #.",
  "Incorrect email or password.": "Email atau sandi salah.",
  "Please verify your email before signing in.": "Verifikasi email dulu sebelum masuk.",
  "An account with this email already exists.": "Email ini sudah punya akun.",
  "That password does not meet the security requirements.": "Sandinya belum cukup kuat.",
  "Choose a password different from your current password.": "Pakai sandi yang beda dari sandi sekarang.",
  "Too many attempts. Please wait a moment and try again.": "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.",
  "This link has expired or is invalid. Please request a new one.": "Link ini sudah nggak berlaku. Minta yang baru.",
  "Something went wrong. Please try again.": "Ada yang error. Coba lagi.",
  "Invalid password reset request.": "Permintaan ganti sandi nggak valid.",
  "This reset link has expired or is invalid.": "Link ganti sandi ini sudah nggak berlaku.",
  "Unable to update your password.": "Sandi gagal diganti. Coba lagi.",
  "Invalid account deletion request.": "Permintaan hapus akun nggak valid.",
  "Your session has expired. Please sign in again.": "Sesi sudah habis. Masuk lagi dulu.",
  "Unable to delete your account right now.": "Akun gagal dihapus. Coba lagi nanti.",
  "Account deletion is not configured.": "Hapus akun lagi nggak tersedia.",
};

/** The Indonesian text of a known message. Other messages stay as they are. */
export function translateAuthMessage(message: string): string {
  return TRANSLATIONS[message] ?? message;
}
