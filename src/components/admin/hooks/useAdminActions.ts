'use client';

import { useState, useCallback } from 'react';
import {
  collection,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import {
  sendEmail,
  buildApprovalEmail,
  buildDismissalEmail,
  buildCustomEmail,
} from '@/lib/email/sendEmail';
import { generateReferralCode, addDaysToDate } from '@/lib/subscription/status';
import { verifyPayment, recordManualPayment } from '@/lib/firebase/payments';
import type { AppModule } from '@/lib/rights/rights';
import type { NewSignup, SurveyorAdminProfile } from '../types';
import type { PaymentRecord } from '@/types/payment';
import { REFERRAL_TRIAL_BONUS_DAYS, REFERRALS_ENABLED } from '@/lib/subscription/plans';

interface UseAdminActionsParams {
  fetchAllProfiles: () => Promise<Map<string, SurveyorAdminProfile>>;
  fetchSignups: (mapOverride?: Map<string, SurveyorAdminProfile>) => Promise<void>;
  fetchPayments?: () => Promise<void>;
  setSurveyors: React.Dispatch<React.SetStateAction<SurveyorAdminProfile[]>>;
  setSignups: React.Dispatch<React.SetStateAction<NewSignup[]>>;
  adminUid?: string;
}

interface UseAdminActionsReturn {
  processingId: string | null;
  handleApprove: (signup: NewSignup, trialDays: number) => Promise<void>;
  handleDismissConfirm: (uid: string, email: string, name: string, reason: string, sendEmailFlag: boolean) => Promise<void>;
  handleSendCustomEmail: (email: string, name: string, subject: string, body: string) => Promise<void>;
  handleUpdateStatus: (uid: string, status: 'active' | 'suspended' | 'readonly') => Promise<void>;
  handleUpdateExpiry: (uid: string, date: string) => Promise<void>;
  handleUpdateId: (uid: string, idStr: string) => Promise<void>;
  handleUpdateName: (uid: string, name: string) => Promise<void>;
  handleExtendSubscription: (uid: string, days: number) => Promise<void>;
  handleDeleteAccount: (uid: string, onDone: () => void) => Promise<void>;
  handleUpdateTeamSeats: (surveyorId: string, seats: number) => Promise<void>;
  handleUpdateAllowedModules: (surveyorId: string, modules: AppModule[] | null) => Promise<void>;
  handleVerify: (payment: PaymentRecord, duration: number, adminNotes?: string) => Promise<void>;
  handleRecordManualPayment: (
    userUid: string,
    data: {
      amount: number;
      transactionId?: string;
      durationDays: number;
      paymentMode?: string;
      adminNotes?: string;
      planName?: string;
    }
  ) => Promise<void>;
}

export function useAdminActions({
  fetchAllProfiles,
  fetchSignups,
  fetchPayments,
  setSurveyors,
  setSignups,
  adminUid,
}: UseAdminActionsParams): UseAdminActionsReturn {
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleApprove = useCallback(async (signup: NewSignup, trialDays: number) => {
    setProcessingId(signup.uid);
    try {
      const profileRef = doc(db, 'users', signup.uid, 'profile', 'current');
      const profileSnap = await getDoc(profileRef);
      const profileData = profileSnap.exists() ? profileSnap.data() : {};
      const authorName = profileData.name || signup.profileName || signup.name || signup.displayName || 'USER';
      const authorEmail = profileData.email || signup.email;

      // Referred signups get extra trial days automatically — the admin's
      // trialDays input stays the base, so the bonus can't be forgotten.
      const effectiveTrialDays = REFERRALS_ENABLED && profileData.referredBy
        ? trialDays + REFERRAL_TRIAL_BONUS_DAYS
        : trialDays;

      const trialStart = new Date().toISOString();
      const trialEnd = addDaysToDate(trialStart, effectiveTrialDays);
      const refCode = generateReferralCode(authorName);

      await setDoc(profileRef, {
        subscriptionStatus: 'trial',
        subscriptionExpiry: trialEnd,
        trialStartDate: trialStart,
        trialEndDate: trialEnd,
        referralCode: refCode,
        // isAdmin left untouched: approving must never demote an admin.
        email: authorEmail,
        displayName: signup.displayName || profileData.displayName || '',
        updatedAt: Timestamp.now(),
      }, { merge: true });
      await deleteDoc(doc(db, 'newSignups', signup.uid));

      try {
        const emailContent = buildApprovalEmail(authorName);
        sendEmail({ to: authorEmail, ...emailContent });
      } catch { /* non-fatal */ }

      setSignups(prev => prev.filter(s => s.uid !== signup.uid));
      await fetchAllProfiles();
    } catch (error) {
      console.error('Failed to approve:', error);
      alert('Approval failed. Check console.');
    } finally {
      setProcessingId(null);
    }
  }, [fetchAllProfiles, setSignups]);

  const handleDismissConfirm = useCallback(async (
    uid: string,
    email: string,
    name: string,
    reason: string,
    sendEmailFlag: boolean,
  ) => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      await setDoc(profileRef, {
        accessRequestSubmitted: false,
        dismissReason: reason.trim() || 'Please resubmit with corrected details.',
        updatedAt: Timestamp.now(),
      }, { merge: true });
      await deleteDoc(doc(db, 'newSignups', uid));

      if (sendEmailFlag) {
        try {
          const resolvedReason = reason.trim() || 'Please resubmit your registration details.';
          const emailContent = buildDismissalEmail(name, resolvedReason);
          sendEmail({ to: email, ...emailContent });
        } catch { /* non-fatal */ }
      }

      setSignups(prev => prev.filter(s => s.uid !== uid));
    } catch (error) {
      console.error('Failed to dismiss:', error);
    } finally {
      setProcessingId(null);
    }
  }, [setSignups]);

  const handleSendCustomEmail = useCallback(async (
    email: string,
    name: string,
    subject: string,
    body: string,
  ) => {
    const emailContent = buildCustomEmail(name, subject.trim(), body.trim());
    sendEmail({ to: email, ...emailContent });
    alert('Your email client was opened. Please hit "Send" from surveyosprime@gmail.com.');
  }, []);

  const handleUpdateStatus = useCallback(async (uid: string, status: 'active' | 'suspended' | 'readonly') => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      await updateDoc(profileRef, { subscriptionStatus: status, updatedAt: Timestamp.now() });
      setSurveyors(prev => prev.map(s => s.id === uid ? { ...s, subscriptionStatus: status } : s));
    } catch (error) {
      console.error('Failed to update status:', error);
      alert('Failed to update status. Check console.');
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleUpdateExpiry = useCallback(async (uid: string, date: string) => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      await updateDoc(profileRef, { subscriptionExpiry: date, updatedAt: Timestamp.now() });
      setSurveyors(prev => prev.map(s => s.id === uid ? { ...s, subscriptionExpiry: date } : s));
    } catch (error) {
      console.error('Failed to update expiry:', error);
      alert('Failed to update expiry. Check console.');
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleUpdateId = useCallback(async (uid: string, idStr: string) => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      await updateDoc(profileRef, { surveyorId: idStr, updatedAt: Timestamp.now() });
      setSurveyors(prev => prev.map(s => s.id === uid ? { ...s, surveyorId: idStr } : s));
    } catch (error) {
      console.error('Failed to update ID:', error);
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleUpdateName = useCallback(async (uid: string, name: string) => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      await updateDoc(profileRef, { name, updatedAt: Timestamp.now() });
      setSurveyors(prev => prev.map(s => s.id === uid ? { ...s, name } : s));
    } catch (error) {
      console.error('Failed to update name:', error);
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleExtendSubscription = useCallback(async (uid: string, days: number) => {
    setProcessingId(uid);
    try {
      const profileRef = doc(db, 'users', uid, 'profile', 'current');
      const profileSnap = await getDoc(profileRef);
      const data = profileSnap.exists() ? profileSnap.data() : {};
      const currentExpiry = data.subscriptionExpiry || null;
      const currentStatus: string = data.subscriptionStatus || 'readonly';

      // Guard: warn admin that suspended accounts stay suspended after extension.
      if (currentStatus === 'suspended') {
        const confirmed = window.confirm(
          'This surveyor is currently SUSPENDED.\n\n' +
          'Extending their subscription will update the expiry date but will NOT reactivate their account — ' +
          'they will remain suspended until you click "Activate".\n\n' +
          'Continue with extension?',
        );
        if (!confirmed) {
          setProcessingId(null);
          return;
        }
      }

      // Extend from current expiry if in future, otherwise from today
      const newExpiry = addDaysToDate(
        currentExpiry && new Date(currentExpiry) > new Date() ? currentExpiry : null,
        days,
      );
      // Promote readonly/trial to active on extension; keep suspended as-is (admin confirmed above)
      const newStatus = (currentStatus === 'readonly' || currentStatus === 'trial') ? 'active' : currentStatus;

      await updateDoc(profileRef, {
        subscriptionExpiry: newExpiry,
        subscriptionStatus: newStatus,
        updatedAt: Timestamp.now(),
      });
      setSurveyors(prev => prev.map(s =>
        s.id === uid
          ? { ...s, subscriptionExpiry: newExpiry, subscriptionStatus: newStatus as SurveyorAdminProfile['subscriptionStatus'] }
          : s,
      ));
    } catch (error) {
      console.error('Failed to extend subscription:', error);
      alert('Extension failed. Check console.');
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleDeleteAccount = useCallback(async (uid: string, onDone: () => void) => {
    setProcessingId(uid);
    try {
      const claimsSnap = await getDocs(collection(db, 'users', uid, 'claims'));
      const claimDocs = claimsSnap.docs;
      for (let i = 0; i < claimDocs.length; i += 499) {
        const batch = writeBatch(db);
        claimDocs.slice(i, i + 499).forEach(d => batch.delete(d.ref));
        await batch.commit();
      }

      const paymentsSnap = await getDocs(collection(db, 'users', uid, 'payments'));
      const paymentDocs = paymentsSnap.docs;
      for (let i = 0; i < paymentDocs.length; i += 499) {
        const batch = writeBatch(db);
        paymentDocs.slice(i, i + 499).forEach(d => batch.delete(d.ref));
        await batch.commit();
      }

      const profileBatch = writeBatch(db);
      profileBatch.delete(doc(db, 'users', uid, 'profile', 'current'));
      await profileBatch.commit();

      try { await deleteDoc(doc(db, 'newSignups', uid)); } catch { /* may not exist */ }

      onDone();
    } catch (error) {
      console.error('Failed to delete account:', error);
      alert('Account deletion failed. Check console.');
    } finally {
      setProcessingId(null);
    }
  }, []);

  const handleUpdateTeamSeats = useCallback(async (surveyorId: string, seats: number) => {
    setProcessingId(surveyorId);
    try {
      const validSeats = Math.max(0, Math.floor(seats));
      const currentRef = doc(db, 'users', surveyorId, 'profile', 'current');
      await updateDoc(currentRef, {
        maxTeamSeats: validSeats,
        updatedAt: serverTimestamp(),
      });
      setSurveyors(prev =>
        prev.map(s => (s.id === surveyorId ? { ...s, maxTeamSeats: validSeats } : s))
      );
      toast.success(`Updated team seats to ${validSeats}`);
    } catch (error) {
      console.error('Error updating team seats:', error);
      toast.error('Failed to update team seats');
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleUpdateAllowedModules = useCallback(async (surveyorId: string, modules: AppModule[] | null) => {
    setProcessingId(surveyorId);
    try {
      const currentRef = doc(db, 'users', surveyorId, 'profile', 'current');
      await updateDoc(currentRef, {
        allowedModules: modules === null ? deleteField() : modules,
        updatedAt: serverTimestamp(),
      });
      setSurveyors(prev =>
        prev.map(s => (s.id === surveyorId ? { ...s, allowedModules: modules ?? undefined } : s))
      );
      toast.success(modules === null ? 'All modules allowed' : 'Updated allowed modules');
    } catch (error) {
      console.error('Error updating allowed modules:', error);
      toast.error('Failed to update modules');
    } finally {
      setProcessingId(null);
    }
  }, [setSurveyors]);

  const handleVerify = useCallback(async (
    payment: PaymentRecord,
    duration: number,
    adminNotes?: string
  ) => {
    if (!payment.userUid || !payment.id) {
      toast.error('Payment record is missing userUid or payment ID');
      return;
    }
    const effectiveAdminUid = adminUid || 'admin';
    setProcessingId(payment.id);
    try {
      await verifyPayment(payment.userUid, payment.id, effectiveAdminUid, duration, adminNotes);
      toast.success('Payment verified successfully');
      if (fetchPayments) {
        await fetchPayments();
      }
      await fetchAllProfiles();
    } catch (error) {
      console.error('Failed to verify payment:', error);
      toast.error('Payment verification failed');
      throw error;
    } finally {
      setProcessingId(null);
    }
  }, [adminUid, fetchPayments, fetchAllProfiles]);

  const handleRecordManualPayment = useCallback(async (
    userUid: string,
    data: {
      amount: number;
      transactionId?: string;
      durationDays: number;
      paymentMode?: string;
      adminNotes?: string;
      planName?: string;
    }
  ) => {
    const effectiveAdminUid = adminUid || 'admin';
    setProcessingId(userUid);
    try {
      await recordManualPayment(effectiveAdminUid, userUid, data);
      toast.success('Manual payment recorded successfully');
      if (fetchPayments) {
        await fetchPayments();
      }
      await fetchAllProfiles();
    } catch (error) {
      console.error('Failed to record manual payment:', error);
      toast.error('Failed to record manual payment');
      throw error;
    } finally {
      setProcessingId(null);
    }
  }, [adminUid, fetchPayments, fetchAllProfiles]);

  return {
    processingId,
    handleApprove,
    handleDismissConfirm,
    handleSendCustomEmail,
    handleUpdateStatus,
    handleUpdateExpiry,
    handleUpdateId,
    handleUpdateName,
    handleExtendSubscription,
    handleDeleteAccount,
    handleUpdateTeamSeats,
    handleUpdateAllowedModules,
    handleVerify,
    handleRecordManualPayment,
  };
}
