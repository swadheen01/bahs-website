"use client";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { FaLock } from "react-icons/fa";

/** The testimonial (প্রশংসাপত্র) generator is only for admins and teachers. */
export default function TestimonialGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
        <div className="flex items-center gap-3 bg-white px-6 py-4 rounded-2xl shadow-md border border-gray-200">
          <div className="w-5 h-5 border-2 border-[#051939] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-bold text-gray-700 font-bengali">লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  if (!user || (user.role !== "admin" && user.role !== "teacher")) {
    return (
      <div className="min-h-[60vh] bg-slate-50 flex items-center justify-center p-8 font-bengali">
        <div className="bg-white max-w-md w-full text-center px-8 py-10 rounded-2xl shadow-md border border-gray-200">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-50 flex items-center justify-center">
            <FaLock className="text-amber-600" size={22} />
          </div>
          <h1 className="text-xl font-bold text-[#051939] mb-2">প্রশংসাপত্র তৈরি সংরক্ষিত</h1>
          <p className="text-sm text-gray-600 mb-6">
            প্রশংসাপত্র শুধুমাত্র বিদ্যালয়ের শিক্ষক ও এডমিন তৈরি করতে পারবেন। প্রশংসাপত্রের প্রয়োজন হলে বিদ্যালয়ের অফিসে যোগাযোগ করুন।
          </p>
          {!user ? (
            <Link href="/login" className="inline-block bg-[#051939] hover:bg-[#0a2a5c] text-white px-6 py-2.5 rounded-lg text-sm font-bold">
              শিক্ষক / এডমিন লগইন
            </Link>
          ) : (
            <Link href="/" className="inline-block bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-2.5 rounded-lg text-sm font-bold">
              হোমপেজে ফিরে যান
            </Link>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
