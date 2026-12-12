import { UserAccount, UserRole } from '../types';

export const AUTHORIZED_USERS: UserAccount[] = [
  // Account Managers
  {
    id: 'am-1',
    name: 'Shakti',
    email: 'wmdklshakti@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Account Manager',
    avatarInitials: 'SK',
    phone: '+60194167570',
  },
  {
    id: 'am-2',
    name: 'Kavita',
    email: 'wmdklkavita@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Account Manager',
    avatarInitials: 'KV',
    phone: '',
  },
  {
    id: 'am-3',
    name: 'Linda',
    email: 'wmdkllinda@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Account Manager',
    avatarInitials: 'LD',
    phone: '',
  },
  // Salesmen (Account Manager permissions)
  {
    id: 'am-4',
    name: 'Wan',
    email: 'wmdwan@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'WN',
    phone: '',
  },
  {
    id: 'am-5',
    name: 'Winnie',
    email: 'wmdwinnie@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'WI',
    phone: '',
  },
  {
    id: 'am-6',
    name: 'Lyna',
    email: 'wmdlyna@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'LY',
    phone: '',
  },
  {
    id: 'am-7',
    name: 'Khairul',
    email: 'wmdkhairul@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'KH',
    phone: '',
  },
  {
    id: 'am-8',
    name: 'Erie',
    email: 'wmderie@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'ER',
    phone: '',
  },
  {
    id: 'am-9',
    name: 'Helen',
    email: 'wmdhelen@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'HL',
    phone: '',
  },
  {
    id: 'am-10',
    name: 'Hamka',
    email: 'wmdhamka@gmail.com',
    password: '',
    role: 'account_manager',
    roleLabel: 'Salesman',
    avatarInitials: 'HM',
    phone: '',
  },

  // Managers
  {
    id: 'mgr-1',
    name: 'Muugaa',
    email: 'cs4@malayanfood.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'MG',
    phone: '+601940017570',
  },
  {
    id: 'mgr-2',
    name: 'Awi',
    email: 'cs3@malayanfood.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'AW',
    phone: '',
  },
  {
    id: 'mgr-3',
    name: 'Jay',
    email: 'wmgjay09@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'JY',
    phone: '',
  },
  {
    id: 'mgr-4',
    name: 'Tamil',
    email: 'info@malayanfood.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'TM',
    phone: '',
  },
  {
    id: 'mgr-5',
    name: 'Aizam',
    email: 'wmgaizam@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'AZ',
    phone: '',
  },
  {
    id: 'mgr-6',
    name: 'Usha',
    email: 'wmdusha@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'US',
    phone: '',
  },
  {
    id: 'mgr-7',
    name: 'Muttha',
    email: 'wmgmuttha@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'MT',
    phone: '',
  },
  {
    id: 'mgr-8',
    name: 'Jay (HR)',
    email: 'wmgjay@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'JH',
    phone: '',
  },
  {
    id: 'mgr-9',
    name: 'Kirthi',
    email: 'wmdkirthi@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'KT',
    phone: '',
  },
  {
    id: 'mgr-10',
    name: 'Nanthini',
    email: 'wmdnanthini@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'NT',
    phone: '',
  },
  {
    id: 'mgr-13',
    name: 'Malik',
    email: 'wmdmalik@gmail.com',
    password: '',
    role: 'manager',
    roleLabel: 'Manager',
    avatarInitials: 'ML',
    phone: '',
  },

  // Admins
  {
    id: 'adm-1',
    name: 'Mr Mani',
    email: 'admin1@gmail.com',
    password: '',
    role: 'admin',
    roleLabel: 'Admin',
    avatarInitials: 'MN',
    phone: '+601157350949',
  },
  {
    id: 'adm-2',
    name: 'Teja',
    email: 'wmgteja@gmail.com',
    password: '',
    role: 'admin',
    roleLabel: 'Admin',
    avatarInitials: 'TJ',
    phone: '',
  },
];

export const ROLE_META: Record<
  UserRole,
  {
    title: string;
    shortTitle: string;
    badgeColor: string;
  }
> = {
  account_manager: {
    title: 'Account Manager',
    shortTitle: 'Account Manager',
    badgeColor: '#0ea5e9',
  },
  manager: {
    title: 'Manager',
    shortTitle: 'Manager',
    badgeColor: '#4f46e5',
  },
  admin: {
    title: 'Admin',
    shortTitle: 'Admin',
    badgeColor: '#10b981',
  },
};

export const CUSTOM_USERS_STORAGE_KEY = 'wm_portal_custom_users_v1';

export function getStoredCustomUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(CUSTOM_USERS_STORAGE_KEY);
    const parsed: UserAccount[] = raw ? JSON.parse(raw) : [];
    // Strictly only 2 Admins allowed in system (Mr Mani & Teja) - disallow custom admin accounts
    return parsed.filter((u) => u.role !== 'admin');
  } catch {
    return [];
  }
}

export function saveStoredCustomUser(user: UserAccount): void {
  // Never allow custom accounts with admin role
  if (user.role === 'admin') return;

  try {
    const existing = getStoredCustomUsers();
    const filtered = existing.filter((u) => u.email.toLowerCase() !== user.email.toLowerCase());
    localStorage.setItem(CUSTOM_USERS_STORAGE_KEY, JSON.stringify([...filtered, user]));
  } catch {
    // ignore
  }
}

export function authenticateUser(
  emailInput: string,
  passwordInput: string,
  selectedRole: UserRole
): { success: boolean; user?: UserAccount; error?: string } {
  const normalizedEmail = emailInput.trim().toLowerCase();
  const trimmedPassword = passwordInput.trim();

  // 1. Check predefined authorized users
  const matchedUser = AUTHORIZED_USERS.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );

  if (matchedUser) {
    if (matchedUser.role !== selectedRole) {
      return {
        success: false,
        error: `Please select the ${matchedUser.roleLabel} tab to sign in with this account.`,
      };
    }

    if (!matchedUser.password || matchedUser.password !== trimmedPassword) {
      return {
        success: false,
        error: 'Please sign in through WMD Hub (SSO).',
      };
    }

    return {
      success: true,
      user: matchedUser,
    };
  }

  // Strictly enforce that only the 2 authorized admins (Mr Mani & Teja) can sign in as Admin
  if (selectedRole === 'admin') {
    return {
      success: false,
      error: 'Access denied: Only authorized administrators (Mr Mani & Teja) may sign in.',
    };
  }

  // 2. Check previously saved custom users
  const customUsers = getStoredCustomUsers();
  const matchedCustom = customUsers.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );

  if (matchedCustom) {
    if (matchedCustom.role !== selectedRole) {
      return {
        success: false,
        error: `Please select the ${matchedCustom.roleLabel} tab to sign in with this account.`,
      };
    }
    if (matchedCustom.password !== trimmedPassword) {
      return {
        success: false,
        error: 'Invalid password.',
      };
    }
    return {
      success: true,
      user: matchedCustom,
    };
  }

  // 3. Allow signing in with a new / different email on the fly (Account Managers and Managers only)
  const roleMeta = ROLE_META[selectedRole];
  const nameFromEmail = normalizedEmail.split('@')[0];
  const capitalizedName =
    nameFromEmail.charAt(0).toUpperCase() + nameFromEmail.slice(1);
  const newAccount: UserAccount = {
    id: `custom-usr-${Date.now()}`,
    name: capitalizedName,
    email: normalizedEmail,
    password: trimmedPassword,
    role: selectedRole,
    roleLabel: roleMeta.title,
    avatarInitials: capitalizedName.substring(0, 2).toUpperCase(),
    phone: '',
  };

  saveStoredCustomUser(newAccount);

  return {
    success: true,
    user: newAccount,
  };
}
