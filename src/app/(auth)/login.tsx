import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowRight, KeyRound, Mail, X } from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { teacherApiFetch } from "@/lib/api/client";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";
import type { TeacherAuthResponse } from "@/types/teacher";

export default function TeacherLoginScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTeacherTheme();
  const applyAuthResponse = useTeacherAuthStore((s) => s.applyAuthResponse);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"REQUEST" | "RESET">("REQUEST");
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotHint, setForgotHint] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  const openForgotModal = () => {
    setForgotIdentifier(identifier.trim());
    setForgotOtp("");
    setForgotNewPassword("");
    setForgotConfirmPassword("");
    setForgotHint(null);
    setForgotError(null);
    setForgotStep("REQUEST");
    setForgotOpen(true);
  };

  const handleRequestOtp = async () => {
    setForgotError(null);
    if (!forgotIdentifier.trim()) {
      setForgotError("Enter your registered email or 10-digit mobile number.");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await teacherApiFetch<{
        ok: boolean;
        maskedEmail: string | null;
        message: string;
      }>("/api/teacher/v1/auth/forgot-password", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });
      setForgotHint(res.message);
      setForgotStep("RESET");
    } catch (err: any) {
      setForgotError(err?.message || "Could not send reset code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setForgotError(null);
    if (!/^\d{6}$/.test(forgotOtp.trim())) {
      setForgotError("Enter the 6-digit reset code sent to your email.");
      return;
    }
    if (forgotNewPassword.length < 6) {
      setForgotError("Password must be at least 6 characters.");
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError("Passwords do not match.");
      return;
    }

    setForgotLoading(true);
    try {
      const res = await teacherApiFetch<{ success: boolean; message: string }>(
        "/api/teacher/v1/auth/reset-password",
        {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({
            identifier: forgotIdentifier.trim(),
            otp: forgotOtp.trim(),
            newPassword: forgotNewPassword,
          }),
        },
      );
      setForgotOpen(false);
      setIdentifier(forgotIdentifier.trim());
      setPassword("");
      Alert.alert(
        "Password Updated",
        res.message || "You can now sign in with your new password.",
      );
    } catch (err: any) {
      setForgotError(err?.message || "Could not reset password.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogin = async () => {
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Please enter your email or mobile number and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await teacherApiFetch<TeacherAuthResponse>(
        "/api/teacher/v1/auth/login",
        {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
            platform: Platform.OS,
          }),
        },
      );
      await applyAuthResponse(res);
      router.replace("/(app)/(tabs)");
    } catch (err: any) {
      setError(err?.message || "Sign in failed. Check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, "#FFFFFF"]}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Logo */}
          <View style={styles.topBrand}>
            <View style={styles.logoCard}>
              <Image
                source={require("../../../assets/images/splash-icon.png")}
                style={styles.logoImg}
                contentFit="contain"
              />
            </View>
            <Text style={[styles.appLabel, { color: theme.text }]}>
              ERP Faculty
            </Text>
          </View>

          {/* Curved White Form Sheet */}
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 28) + 12 },
            ]}
          >
            <Text style={[styles.title, { color: theme.text }]}>
              Faculty Sign In
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Sign in with your ERP staff email or registered mobile number and
              password.
            </Text>

            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>
                  Email or Mobile Number
                </Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <Mail size={18} color={theme.brandPrimary} />
                  <TextInput
                    value={identifier}
                    onChangeText={setIdentifier}
                    placeholder="teacher@institute.com or 9876543210"
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={[styles.input, { color: theme.text }]}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>
                  Password
                </Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <KeyRound size={18} color={theme.brandPrimary} />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry
                    style={[styles.input, { color: theme.text }]}
                  />
                </View>
              </View>

              <View style={styles.forgotRow}>
                <Pressable onPress={openForgotModal} hitSlop={8}>
                  <Text
                    style={[styles.forgotLink, { color: theme.brandDeep }]}
                  >
                    Forgot password?
                  </Text>
                </Pressable>
              </View>

              {error ? (
                <View
                  style={[styles.errorBox, { backgroundColor: theme.dangerBg }]}
                >
                  <Text style={[styles.errorText, { color: theme.dangerText }]}>
                    {error}
                  </Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleLogin}
                disabled={loading}
                style={({ pressed }) => [
                  styles.btnWrap,
                  { opacity: loading || pressed ? 0.88 : 1 },
                ]}
              >
                <LinearGradient
                  colors={[theme.brandPrimary, theme.brandDeep]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitBtn}
                >
                  {loading ? (
                    <ActivityIndicator color={theme.onBrandPrimary} />
                  ) : (
                    <>
                      <Text
                        style={[
                          styles.submitText,
                          { color: theme.onBrandPrimary },
                        ]}
                      >
                        Sign In
                      </Text>
                      <ArrowRight size={18} color={theme.onBrandPrimary} />
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={forgotOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.brandBorder,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {forgotStep === "REQUEST"
                  ? "Forgot Password"
                  : "Enter Reset Code"}
              </Text>
              <Pressable onPress={() => setForgotOpen(false)} hitSlop={8}>
                <X size={20} color={theme.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              {forgotStep === "REQUEST"
                ? "Enter your ERP staff email or mobile number. We will send a 6-digit verification code to your registered email."
                : forgotHint ||
                  "Enter the 6-digit code sent to your email and choose a new password."}
            </Text>

            {forgotStep === "REQUEST" ? (
              <View style={styles.modalForm}>
                <TextInput
                  value={forgotIdentifier}
                  onChangeText={setForgotIdentifier}
                  placeholder="Email or 10-digit mobile number"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[
                    styles.modalInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                />

                {forgotError ? (
                  <Text
                    style={[styles.modalError, { color: theme.dangerText }]}
                  >
                    {forgotError}
                  </Text>
                ) : null}

                <Pressable
                  disabled={forgotLoading}
                  onPress={handleRequestOtp}
                  style={[
                    styles.modalBtn,
                    { backgroundColor: theme.brandPrimary },
                  ]}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color={theme.onBrandPrimary} />
                  ) : (
                    <Text
                      style={[
                        styles.modalBtnText,
                        { color: theme.onBrandPrimary },
                      ]}
                    >
                      Send Reset Code
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.modalForm}>
                <TextInput
                  value={forgotOtp}
                  onChangeText={setForgotOtp}
                  placeholder="6-digit code"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  style={[
                    styles.modalInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                />
                <TextInput
                  value={forgotNewPassword}
                  onChangeText={setForgotNewPassword}
                  placeholder="New password (min 6 chars)"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry
                  style={[
                    styles.modalInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                />
                <TextInput
                  value={forgotConfirmPassword}
                  onChangeText={setForgotConfirmPassword}
                  placeholder="Confirm new password"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry
                  style={[
                    styles.modalInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                />

                {forgotError ? (
                  <Text
                    style={[styles.modalError, { color: theme.dangerText }]}
                  >
                    {forgotError}
                  </Text>
                ) : null}

                <View style={styles.modalActions}>
                  <Pressable
                    onPress={() => {
                      setForgotError(null);
                      setForgotStep("REQUEST");
                    }}
                    style={[
                      styles.modalBackBtn,
                      { borderColor: theme.brandBorder },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modalBackText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Back
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={forgotLoading}
                    onPress={handleResetPassword}
                    style={[
                      styles.modalBtn,
                      { flex: 1, backgroundColor: theme.brandPrimary },
                    ]}
                  >
                    {forgotLoading ? (
                      <ActivityIndicator color={theme.onBrandPrimary} />
                    ) : (
                      <Text
                        style={[
                          styles.modalBtnText,
                          { color: theme.onBrandPrimary },
                        ]}
                      >
                        Reset Password
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  topBrand: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 24,
  },
  logoCard: {
    width: 84,
    height: 84,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 6,
  },
  logoImg: {
    width: 66,
    height: 66,
  },
  appLabel: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: 24,
    paddingTop: 28,
    gap: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 8,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 52,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
  },
  errorBox: {
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  btnWrap: {
    marginTop: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  submitBtn: {
    height: 54,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitText: {
    fontSize: 16,
    fontWeight: "800",
  },
  forgotRow: {
    alignItems: "flex-end",
    marginTop: -4,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  modalSub: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalForm: {
    gap: 10,
    marginTop: 4,
  },
  modalInput: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14.5,
    fontWeight: "500",
  },
  modalError: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  modalBackBtn: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackText: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  modalBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: {
    fontSize: 14.5,
    fontWeight: "800",
  },
});
