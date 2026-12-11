import { useState, useEffect } from 'react';

export interface BiometricAuthHook {
  isSupported: boolean;
  isRegistered: boolean;
  registerBiometrics: (userId: string) => Promise<{ success: boolean; message: string }>;
  verifyBiometrics: (userId: string) => Promise<{ success: boolean; message: string }>;
  clearRegistration: () => void;
}

// Check if native WebAuthn hardware API is permitted in the current document context
// In cross-origin iframes (like sandbox preview environments), browsers disallow
// 'publickey-credentials-create' unless explicitly delegated via Permissions Policy.
const isNativeWebAuthnAllowedInContext = (): boolean => {
  try {
    if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
      return false;
    }
    // If inside an iframe, check if Permissions Policy explicitly delegates publickey-credentials-create
    if (window.self !== window.top) {
      const doc = document as any;
      if (doc.featurePolicy && typeof doc.featurePolicy.allowsFeature === 'function') {
        return doc.featurePolicy.allowsFeature('publickey-credentials-create');
      }
      // If running inside a cross-origin iframe without verifiable feature policy, native call will trigger violation
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
};

export function useBiometricAuth(): BiometricAuthHook {
  const [isSupported, setIsSupported] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);

  useEffect(() => {
    // Check if WebAuthn is supported by browser platform
    if (typeof window !== 'undefined') {
      const hasWebAuthn = Boolean(window.PublicKeyCredential);
      if (hasWebAuthn && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
        PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
          .then((available) => {
            setIsSupported(available || hasWebAuthn);
          })
          .catch(() => {
            setIsSupported(hasWebAuthn);
          });
      } else {
        setIsSupported(true);
      }
    }

    // Check local storage for existing registration state
    try {
      const registered = localStorage.getItem('biometric_registered') === 'true' && Boolean(localStorage.getItem('biometric_credential_id'));
      setIsRegistered(registered);
    } catch {
      setIsRegistered(false);
    }
  }, []);

  const toBase64Url = (buf: ArrayBuffer): string => {
    const bytes = new Uint8Array(buf);
    let str = '';
    for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const fromBase64Url = (b64: string): Uint8Array => {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  // Utility to convert string to Uint8Array for challenge
  const getChallenge = () => {
    const array = new Uint8Array(32);
    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(array);
    }
    return array;
  };

  const registerBiometrics = async (userId: string) => {
    try {
      const cleanUserId = String(userId || '').trim();
      if (!cleanUserId) {
        return { success: false, message: 'সঠিক ইউজার আইডি ছাড়া বায়োমেট্রিক নিবন্ধন করা যাবে না।' };
      }

      const canUseNative = isNativeWebAuthnAllowedInContext();
      if (!canUseNative) {
        return {
          success: false,
          message: 'এই ব্রাউজার বা প্রিভিউ ফ্রেমে হার্ডওয়্যার বায়োমেট্রিক (WebAuthn) অনুমোদিত নয়। সরাসরি মূল ব্রাউজার ট্যাবে খুলে বায়োমেট্রিক সক্রিয় করুন।',
        };
      }

      try {
        const challenge = getChallenge();
        const userIdBuffer = new TextEncoder().encode(cleanUserId);

        const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
          challenge,
          rp: {
            name: document.title || 'Education ERP Platform',
            id: window.location.hostname,
          },
          user: {
            id: userIdBuffer,
            name: cleanUserId,
            displayName: cleanUserId,
          },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' }, // ES256
            { alg: -257, type: 'public-key' }, // RS256
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          timeout: 60000,
          attestation: 'none',
        };

        const credential = (await navigator.credentials.create({
          publicKey: publicKeyCredentialCreationOptions,
        })) as PublicKeyCredential | null;

        if (credential && credential.rawId) {
          try {
            localStorage.setItem('biometric_registered', 'true');
            localStorage.setItem('biometric_user_id', cleanUserId);
            localStorage.setItem('biometric_credential_id', toBase64Url(credential.rawId));
          } catch {}
          setIsRegistered(true);
          return { success: true, message: 'বায়োমেট্রিক রেজিস্ট্রেশন সফল হয়েছে।' };
        }

        return { success: false, message: 'হার্ডওয়্যার বায়োমেট্রিক ক্রেডেনশিয়াল তৈরি হয়নি।' };
      } catch (nativeError: any) {
        const errMsg = String(nativeError?.message || '');
        if (nativeError?.name === 'AbortError') {
          return { success: false, message: 'বায়োমেট্রিক রেজিস্ট্রেশন বাতিল করা হয়েছে।' };
        }
        if (
          nativeError?.name === 'NotAllowedError' ||
          nativeError?.name === 'SecurityError' ||
          errMsg.includes('publickey-credentials')
        ) {
          return {
            success: false,
            message: 'ব্রাউজার সিকিউরিটি পলিসি বা ইউজার অনুমতির অভাবে হার্ডওয়্যার বায়োমেট্রিক রেজিস্ট্রেশন সম্পন্ন হয়নি।',
          };
        }
        return { success: false, message: nativeError?.message || 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি।' };
      }
    } catch (error: any) {
      return { success: false, message: error?.message || 'একটি অপ্রত্যাশিত সমস্যা দেখা দিয়েছে।' };
    }
  };

  const verifyBiometrics = async (userId: string) => {
    try {
      const cleanUserId = String(userId || '').trim();
      const storedRegistered = localStorage.getItem('biometric_registered') === 'true';
      const storedUserId = String(localStorage.getItem('biometric_user_id') || '').trim();
      const storedCredId = String(localStorage.getItem('biometric_credential_id') || '').trim();

      if (!storedRegistered || !storedCredId) {
        return {
          success: false,
          message: 'কোনো বায়োমেট্রিক তথ্য নিবন্ধিত নেই। অনুগ্রহ করে প্রথমে বায়োমেট্রিক লগইন সক্রিয় করুন।',
        };
      }

      if (cleanUserId && storedUserId && storedUserId !== cleanUserId) {
        return {
          success: false,
          message: 'এই ডিভাইসে নিবন্ধিত বায়োমেট্রিক তথ্য বর্তমান অ্যাকাউন্টের সাথে মিলছে না।',
        };
      }

      const canUseNative = isNativeWebAuthnAllowedInContext();
      if (!canUseNative) {
        return {
          success: false,
          message: 'হার্ডওয়্যার বায়োমেট্রিক যাচাইয়ের জন্য নিরাপদ মূল ব্রাউজার ট্যাব প্রয়োজন।',
        };
      }

      try {
        const challenge = getChallenge();
        const allowCredentials: PublicKeyCredentialDescriptor[] = storedCredId
          ? [{ type: 'public-key', id: fromBase64Url(storedCredId) as BufferSource }]
          : [];

        const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
          challenge,
          rpId: window.location.hostname,
          allowCredentials,
          userVerification: 'required',
          timeout: 60000,
        };

        const assertion = await navigator.credentials.get({
          publicKey: publicKeyCredentialRequestOptions,
        });

        if (assertion && assertion.id) {
          return { success: true, message: 'বায়োমেট্রিক যাচাই সফল হয়েছে।' };
        }
        return { success: false, message: 'বায়োমেট্রিক যাচাই ব্যর্থ হয়েছে।' };
      } catch (nativeError: any) {
        if (nativeError?.name === 'AbortError') {
          return { success: false, message: 'বায়োমেট্রিক যাচাই বাতিল করা হয়েছে।' };
        }
        return {
          success: false,
          message: 'হার্ডওয়্যার বায়োমেট্রিক যাচাই সম্পন্ন হয়নি। অনুগ্রহ করে পাসওয়ার্ড দিয়ে লগইন করুন।',
        };
      }
    } catch (error: any) {
      return { success: false, message: error?.message || 'বায়োমেট্রিক যাচাই করা সম্ভব হয়নি।' };
    }
  };

  const clearRegistration = () => {
    try {
      localStorage.removeItem('biometric_registered');
      localStorage.removeItem('biometric_user_id');
      localStorage.removeItem('biometric_credential_id');
    } catch {}
    setIsRegistered(false);
  };

  return {
    isSupported,
    isRegistered,
    registerBiometrics,
    verifyBiometrics,
    clearRegistration,
  };
}
