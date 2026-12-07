"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import API from "@/api";
import toast from "react-hot-toast";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function VerifyEmailChangePage() {

    const params = useParams();

    const token = params?.token as string;

    const [loading, setLoading] = useState(Boolean(token));
    const [success, setSuccess] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {

        const verifyEmail = async () => {

            try {
                const res = await API.get(
                    `/users/verify-email-change/${token}`
                );

                setSuccess(true);

                toast.success(
                    res.data.message || "Email updated successfully"
                );

            } catch (err: any) {

                setSuccess(false);

                toast.error(
                    err?.response?.data?.message ||
                    "Invalid or expired verification link"
                );

            } finally {
                setLoading(false);
            }
        };

        if (token) {
            verifyEmail();
        }

    }, [token]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-gray-50 to-white dark:from-slate-900 dark:to-[#090F1D] px-4 transition-colors duration-200">

            <div className="w-full max-w-md rounded-2xl border border-gray-100 dark:border-[#22324D] bg-white dark:bg-[#0F172A] shadow-lg p-8 text-center">

                {loading ? (

                    <WorkComposerLoader
                        variant="inline"
                        size="lg"
                        showLogo
                        label=""
                        className="flex-col py-4"
                    />

                ) : success ? (

                    <>
                        <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-green-100 dark:bg-green-950/60">

                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-8 w-8 text-green-600 dark:text-green-400"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M5 13l4 4L19 7"
                                />
                            </svg>
                        </div>

                        <h2 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">
                            Email Verified
                        </h2>

                        <p className="mt-3 text-sm text-gray-600 dark:text-slate-300">
                            {message}
                        </p>
                    </>

                ) : (

                    <>
                        <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-red-100 dark:bg-red-950/60">

                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-8 w-8 text-red-600 dark:text-red-400"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </div>

                        <h2 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">
                            Verification Failed
                        </h2>

                        <p className="mt-3 text-sm text-gray-600 dark:text-slate-300">
                            {message || (!token ? "Missing verification token." : "Invalid or expired verification link.")}
                        </p>
                    </>

                )}

            </div>
        </div>
    );
}