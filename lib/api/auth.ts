import { api, logout, getCurrentUser, isAuthenticated } from "../apiConfig"
import type { LoginResponse, VerifyOTPResponse, PasswordResetResponse, ApiResponse, User } from "../apiConfig"
import Cookies from "js-cookie"
import { AxiosError } from "axios"

export interface PartnerSignupData {
  email: string
  phone_number: string
  business_name: string
  country_of_incorporation: string
  cac_number?: string
  business_type: string
  business_address?: string
  contact_person_name: string
}

export interface PasswordData {
  setup_token: string
  password: string
  confirm_password: string
}

export interface ChangePasswordData {
  old_password: string
  new_password: string
  confirm_password: string
}

interface AuthErrorResponse {
  message?: string
  extra?: {
    fields?: Record<string, string>
  }
}

const handleApiError = (error: unknown): { message: string; errors?: Record<string, string> } => {
  if (error instanceof AxiosError) {
    const errorData = error.response?.data as AuthErrorResponse
    return {
      message: errorData?.message || "Request failed",
      errors: errorData?.extra?.fields,
    }
  }

  if (error instanceof Error) {
    return { message: error.message }
  }

  return { message: "An unexpected error occurred" }
}

// Pull per-field validation errors out of an API error response, normalised to
// string arrays. Includes non_field_errors (e.g. "Please wait..." messages).
const extractFieldErrors = (error: unknown): Record<string, string[]> => {
  if (!(error instanceof AxiosError)) return {}
  const extra = (error.response?.data as { extra?: { fields?: unknown; non_field_errors?: unknown } })?.extra
  const result: Record<string, string[]> = {}
  const add = (key: string, value: unknown) => {
    const list = (Array.isArray(value) ? value : [value])
      .filter((v) => v !== null && v !== undefined && v !== "")
      .map((v) => String(v))
    if (list.length) result[key] = list
  }
  if (extra?.fields && typeof extra.fields === "object") {
    Object.entries(extra.fields as Record<string, unknown>).forEach(([k, v]) => add(k, v))
  }
  if (extra?.non_field_errors) add("non_field_errors", extra.non_field_errors)
  return result
}

// Save tokens + user cookies after a successful login
const storeSession = (data: {
  access_token: string
  refresh_token: string
  user_id: string
  email: string
  full_name?: string | null
  name?: string | null
  role: string
}): User => {
  Cookies.set("access_token", data.access_token)
  Cookies.set("refresh_token", data.refresh_token)
  const userData: User = {
    id: data.user_id,
    email: data.email,
    name: data.full_name || data.name || data.email.split("@")[0],
    role: data.role,
  }
  Cookies.set("user", JSON.stringify(userData))
  return userData
}

export const authAPI = {
  // Admin login (password step; then authenticator-app code)
  adminLogin: async (email: string, password: string): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/login/", {
        email,
        password,
      })

      return {
        success: true,
        user_id: response.data.user_id,
        message: response.data.message,
        mfa_required: true,
        mfa_setup_required: response.data.mfa_setup_required ?? false,
        totp_secret: response.data.totp_secret,
        otpauth_uri: response.data.otpauth_uri,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Login failed",
      }
    }
  },

  // Partner login (password step; then authenticator-app code)
  partnerLogin: async (email: string, password: string): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/partner/login/", {
        email,
        password,
      })

      // Partners sign in with email + password only: tokens come back directly
      if (response.data.access_token) {
        storeSession(response.data)
      }

      return {
        success: true,
        user_id: response.data.user_id,
        message: response.data.message,
        mfa_required: !response.data.access_token,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Login failed",
      }
    }
  },

  // Verify authenticator-app (TOTP) code for login
  verifyOTP: async (user_id: string, code: string, email: string): Promise<VerifyOTPResponse> => {
    try {
      const response = await api.post("/auth/verify-otp/", {
        user_id,
        code,
        email,
      })

      if (response.data.access_token) {
        const userData = storeSession(response.data)

        return {
          success: true,
          user: userData,
          message: response.data.message,
        }
      }

      return { success: false, message: "OTP verification failed" }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "OTP verification failed",
      }
    }
  },

  verifyPartnerOTP: async (
    user_id: string,
    otp_code: string,
    email: string,
  ): Promise<ApiResponse<{ email: string; setup_token: string }>> => {
    try {
      const response = await api.post("/auth/partner/verify-otp/", {
        user_id,
        otp_code,
        email: email,
      })

      return {
        success: true,
        data: {
          email: response.data.email,
          setup_token: response.data.setup_token,
        },
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "OTP verification failed",
      }
    }
  },

  partnerSetPassword: async (passwordData: PasswordData): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/partner/set-password/", passwordData)

      // The backend logs the partner in straight away: keep the session
      if (response.data.access_token) {
        storeSession(response.data)
      }

      return {
        success: true,
        user_id: response.data.user_id,
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Password setup failed",
      }
    }
  },

  // Password reset request
  passwordResetRequest: async (email: string): Promise<ApiResponse> => {
    try {
      const response = await api.post("/auth/password-reset/request/", {
        email,
      })

      return {
        success: true,
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message, errors } = handleApiError(error)
      return {
        success: false,
        message: message || "Password reset request failed",
        errors: errors || {},
      }
    }
  },

  // Verify password reset OTP
  verifyPasswordResetOTP: async (email: string, code: string): Promise<PasswordResetResponse> => {
    try {
      const response = await api.post("/auth/password-reset/verify-otp/", {
        email,
        code,
      })

      return {
        success: true,
        user_id: response.data.user_id,
        email: response.data.email,
        reset_token_id: response.data.reset_token_id,
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message, errors } = handleApiError(error)
      return {
        success: false,
        message: message || "OTP verification failed",
        errors: errors || {},
      }
    }
  },

  // Complete password reset
  completePasswordReset: async (
    email: string,
    reset_token_id: string,
    new_password: string,
    confirm_password: string,
  ): Promise<ApiResponse> => {
    try {
      const response = await api.post("/auth/password-reset/complete/", {
        email,
        reset_token_id,
        new_password,
        confirm_password,
      })

      return {
        success: true,
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message, errors } = handleApiError(error)
      return {
        success: false,
        message: message || "Password reset failed",
        errors: errors || {},
      }
    }
  },

  // Change password for authenticated user
  changePassword: async (oldPassword: string, newPassword: string, confirmPassword: string): Promise<ApiResponse> => {
    try {
      const response = await api.post("/api/password/change/", {
        old_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })

      return {
        success: true,
        message: response.data.message,
      }
    } catch (error: unknown) {
      const { message, errors } = handleApiError(error)
      return {
        success: false,
        message: message || "Password change failed",
        errors: errors || {},
      }
    }
  },

  // Restart authenticator-app setup for an unfinished partner signup (returns QR data again)
  resendPartnerOTP: async (email: string): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/partner/resend-otp/", { email })
      return {
        success: true,
        user_id: response.data.user_id,
        message: response.data.message,
        mfa_setup_required: response.data.mfa_setup_required ?? false,
        totp_secret: response.data.totp_secret,
        otpauth_uri: response.data.otpauth_uri,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Failed to restart authenticator setup",
      }
    }
  },

  // Partner signup
  partnerSignup: async (userData: PartnerSignupData): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/partner/signup/", userData)

      return {
        success: true,
        user_id: response.data.user_id,
        message: response.data.message,
        setup_token: response.data.setup_token,
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Registration failed",
        fieldErrors: extractFieldErrors(error),
      }
    }
  },

  // Accept admin invitation
  acceptInvitation: async (
    token: string,
    passwordData: Omit<PasswordData, "setup_token">,
  ): Promise<LoginResponse> => {
    try {
      const response = await api.post("/auth/invitations/accept/", {
        token,
        password: passwordData.password,
        confirm_password: passwordData.confirm_password,
      })

      return {
        success: true,
        user_id: response.data.id,
        message: "Invitation accepted successfully",
      }
    } catch (error: unknown) {
      const { message } = handleApiError(error)
      return {
        success: false,
        message: message || "Failed to accept invitation",
      }
    }
  },

  // Logout - invalidates the session immediately server-side, then clears cookies
  logout: async (): Promise<void> => {
    try {
      const refreshToken = Cookies.get("refresh_token")
      await api.post("/auth/logout/", { refresh_token: refreshToken ?? "" })
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      logout()
    }
  },

  getCurrentUser,
  isAuthenticated,
}

export default authAPI
