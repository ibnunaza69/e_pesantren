import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, ne } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema/users";
import { hashPassword, verifyPassword } from "../utils/password";
import { generateToken } from "../utils/jwt";
import { authMiddleware } from "../middleware/auth";
import { registerSchema, loginSchema } from "../validators/auth";

const auth = new Hono();

// ============ RATE LIMITING FOR LOGIN ============
// Simple in-memory rate limiter (for production, use Redis)
const loginAttempts = new Map<
  string,
  { count: number; firstAttempt: number }
>();
const RATE_LIMIT_MAX_ATTEMPTS = 5; // Max login attempts
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes window

function getRateLimitKey(email: string, ip: string): string {
  return `${email.toLowerCase()}:${ip}`;
}

function checkRateLimit(
  email: string,
  ip: string
): { allowed: boolean; remainingAttempts: number; retryAfter?: number } {
  const key = getRateLimitKey(email, ip);
  const now = Date.now();
  const attempt = loginAttempts.get(key);

  // Clean up old entries periodically
  if (loginAttempts.size > 10000) {
    for (const [k, v] of loginAttempts.entries()) {
      if (now - v.firstAttempt > RATE_LIMIT_WINDOW_MS) {
        loginAttempts.delete(k);
      }
    }
  }

  if (!attempt) {
    return { allowed: true, remainingAttempts: RATE_LIMIT_MAX_ATTEMPTS };
  }

  // Check if window has expired
  if (now - attempt.firstAttempt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.delete(key);
    return { allowed: true, remainingAttempts: RATE_LIMIT_MAX_ATTEMPTS };
  }

  // Check if limit exceeded
  if (attempt.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const retryAfter = Math.ceil(
      (RATE_LIMIT_WINDOW_MS - (now - attempt.firstAttempt)) / 1000
    );
    return { allowed: false, remainingAttempts: 0, retryAfter };
  }

  return {
    allowed: true,
    remainingAttempts: RATE_LIMIT_MAX_ATTEMPTS - attempt.count,
  };
}

function recordLoginAttempt(email: string, ip: string): void {
  const key = getRateLimitKey(email, ip);
  const now = Date.now();
  const attempt = loginAttempts.get(key);

  if (!attempt || now - attempt.firstAttempt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAttempt: now });
  } else {
    attempt.count++;
    loginAttempts.set(key, attempt);
  }
}

function clearLoginAttempts(email: string, ip: string): void {
  const key = getRateLimitKey(email, ip);
  loginAttempts.delete(key);
}

// Rate limiting for registration (separate from login)
const registerAttempts = new Map<
  string,
  { count: number; firstAttempt: number }
>();
const REGISTER_RATE_LIMIT_MAX = 3; // Max register attempts per IP
const REGISTER_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour window

function checkRegisterRateLimit(ip: string): {
  allowed: boolean;
  retryAfter?: number;
} {
  const now = Date.now();
  const attempt = registerAttempts.get(ip);

  if (!attempt) {
    return { allowed: true };
  }

  if (now - attempt.firstAttempt > REGISTER_RATE_LIMIT_WINDOW_MS) {
    registerAttempts.delete(ip);
    return { allowed: true };
  }

  if (attempt.count >= REGISTER_RATE_LIMIT_MAX) {
    const retryAfter = Math.ceil(
      (REGISTER_RATE_LIMIT_WINDOW_MS - (now - attempt.firstAttempt)) / 1000
    );
    return { allowed: false, retryAfter };
  }

  return { allowed: true };
}

function recordRegisterAttempt(ip: string): void {
  const now = Date.now();
  const attempt = registerAttempts.get(ip);

  if (!attempt || now - attempt.firstAttempt > REGISTER_RATE_LIMIT_WINDOW_MS) {
    registerAttempts.set(ip, { count: 1, firstAttempt: now });
  } else {
    attempt.count++;
    registerAttempts.set(ip, attempt);
  }
}

// Check if admin exists in database (public endpoint for registration form)
auth.get("/check-admin-exists", async (c) => {
  try {
    const adminUser = await db.query.users.findFirst({
      where: eq(users.role, "admin" as any),
    });

    return c.json({
      success: true,
      data: { adminExists: !!adminUser },
    });
  } catch (error) {
    console.error("Check admin exists error:", error);
    return c.json({ success: false, message: "Failed to check" }, 500);
  }
});

// Register
auth.post("/register", zValidator("json", registerSchema), async (c) => {
  try {
    const { email, password, role } = c.req.valid("json");

    // Get client IP for rate limiting
    const clientIP =
      c.req.header("x-forwarded-for")?.split(",")[0] ||
      c.req.header("x-real-ip") ||
      "unknown";

    // Check rate limit
    const rateCheck = checkRegisterRateLimit(clientIP);
    if (!rateCheck.allowed) {
      return c.json(
        {
          success: false,
          message: `Terlalu banyak percobaan pendaftaran. Coba lagi dalam ${Math.ceil(
            (rateCheck.retryAfter || 3600) / 60
          )} menit.`,
          retryAfter: rateCheck.retryAfter,
        },
        429
      );
    }

    // Security: Prevent registering as admin if admin already exists
    if (role === "admin") {
      const existingAdmin = await db.query.users.findFirst({
        where: eq(users.role, "admin" as any),
      });

      if (existingAdmin) {
        return c.json(
          {
            success: false,
            message: "Admin sudah terdaftar. Hubungi admin untuk membuat akun.",
          },
          403
        );
      }
    }

    // Check if user exists
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (existingUser) {
      return c.json(
        { success: false, message: "Email already registered" },
        400
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user (MySQL doesn't support returning, so we use insertId)
    // Wrap in transaction to ensure consistency
    let newUser: any;
    let token: string = "";

    await db.transaction(async (tx) => {
      const [result] = await tx.insert(users).values({
        email,
        password: hashedPassword,
        role: role || "student",
      });

      const userId = Number(result.insertId);

      // Get the newly created user
      newUser = await tx.query.users.findFirst({
        where: eq(users.id, userId),
      });

      if (!newUser) {
        throw new Error("Failed to create user");
      }

      // Create role-specific profile record
      const defaultName = email.split("@")[0] ?? "User";

      // If role is teacher, staff, or clinic, create teacher record
      // Clinic staff are stored in the teachers table as 'staff' employee type
      if (role === "teacher" || role === "staff" || role === "clinic") {
        const { teachers } = await import("../db/schema/teachers");

        await tx.insert(teachers).values({
          userId: userId,
          fullName: defaultName,
          email: email,
          employeeType: role === "clinic" ? "staff" : role, // Clinic stored as 'staff' type
          status: "active",
          gender: "male", // Default
        });
      }

      // If role is parent, create parent record
      if (role === "parent") {
        const { parents } = await import("../db/schema/students");

        await tx.insert(parents).values({
          userId: userId,
          phone: "", // Will be filled in profile
        });
      }

      // Note: 'student' role requires NIS (unique student ID) which must be
      // assigned by admin. Student profiles are created through admin panel.
    });

    if (!newUser) {
      return c.json({ success: false, message: "Registration failed" }, 500);
    }

    // Record successful registration for rate limiting
    recordRegisterAttempt(clientIP);

    // Generate token
    token = generateToken(newUser);

    return c.json({
      success: true,
      message: "Registration successful",
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          role: newUser.role,
        },
        token,
      },
    });
  } catch (error) {
    console.error("Register error:", error);
    return c.json({ success: false, message: "Registration failed" }, 500);
  }
});

// Login
auth.post("/login", zValidator("json", loginSchema), async (c) => {
  try {
    const { email, password } = c.req.valid("json");

    // Get client IP for rate limiting
    const clientIP =
      c.req.header("x-forwarded-for")?.split(",")[0] ||
      c.req.header("x-real-ip") ||
      "unknown";

    // Check rate limit
    const rateCheck = checkRateLimit(email, clientIP);
    if (!rateCheck.allowed) {
      return c.json(
        {
          success: false,
          message: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(
            (rateCheck.retryAfter || 900) / 60
          )} menit.`,
          retryAfter: rateCheck.retryAfter,
        },
        429 // Too Many Requests
      );
    }

    // Find user
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user) {
      // Record failed attempt
      recordLoginAttempt(email, clientIP);
      return c.json(
        {
          success: false,
          message: "Invalid email or password",
          remainingAttempts: rateCheck.remainingAttempts - 1,
        },
        401
      );
    }

    // Check if user is active
    if (!user.isActive) {
      return c.json({ success: false, message: "Account is deactivated" }, 401);
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.password);

    if (!isValidPassword) {
      // Record failed attempt
      recordLoginAttempt(email, clientIP);
      return c.json(
        {
          success: false,
          message: "Invalid email or password",
          remainingAttempts: rateCheck.remainingAttempts - 1,
        },
        401
      );
    }

    // Clear rate limit on successful login
    clearLoginAttempts(email, clientIP);

    // Generate token
    const token = generateToken(user);

    return c.json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return c.json({ success: false, message: "Login failed" }, 500);
  }
});

// Logout (client-side token removal, but we can log it)
auth.post("/logout", authMiddleware, async (c) => {
  // In JWT-based auth, logout is typically handled client-side
  // Here we just return success
  return c.json({
    success: true,
    message: "Logout successful",
  });
});

// Get current user
auth.get("/me", authMiddleware, async (c) => {
  try {
    const currentUser = c.get("user");

    const user = await db.query.users.findFirst({
      where: eq(users.id, currentUser.userId),
    });

    if (!user) {
      return c.json({ success: false, message: "User not found" }, 404);
    }

    return c.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Get me error:", error);
    return c.json({ success: false, message: "Failed to get user" }, 500);
  }
});

// Get all users (for chat user selection)
auth.get("/users", authMiddleware, async (c) => {
  try {
    const currentUser = c.get("user");
    const { teachers } = await import("../db/schema/teachers");
    const { students, parents } = await import("../db/schema/students");

    // We can't easily do a 4-way left join in one clean query object syntax with conditional logic cleanly in Drizzle indiscriminately.
    // But we can fetch users and then enrich, OR use query builder with left joins.
    // Query builder is better.

    const allUsers = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        name: users.name,
        photo: users.photo,
        teacherName: teachers.fullName,
        studentName: students.fullName,
        parentFatherName: parents.fatherName,
        parentMotherName: parents.motherName,
      })
      .from(users)
      .leftJoin(teachers, eq(users.id, teachers.userId))
      .leftJoin(students, eq(users.id, students.userId))
      .leftJoin(parents, eq(users.id, parents.userId))
      .where(and(eq(users.isActive, true), ne(users.id, currentUser.userId)));

    const mappedUsers = allUsers.map((u) => {
      let displayName = u.name || u.email; // Fallback

      if (u.role === "teacher" && u.teacherName) {
        displayName = u.teacherName;
      } else if (u.role === "student" && u.studentName) {
        displayName = u.studentName;
      } else if (u.role === "parent") {
        displayName =
          u.parentFatherName || u.parentMotherName || u.name || "Orang Tua";
      }

      return {
        id: u.id,
        email: u.email,
        role: u.role,
        name: displayName,
        photo: u.photo, // Include photo if available
      };
    });

    return c.json({
      success: true,
      data: mappedUsers,
    });
  } catch (error) {
    console.error("Get users error:", error);
    return c.json({ success: false, message: "Failed to get users" }, 500);
  }
});

export default auth;
