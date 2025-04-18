import React from 'react';

/**
 * AuthPage component
 * Handles user login and signup UI.
 * Props:
 * - onLogin(email, password)
 * - onSignup(userData)
 * - onSocialLogin(provider)
 */
function AuthPage({ onLogin, onSignup, onSocialLogin }) {
  return (
    <div className="auth-container flex items-center justify-center min-h-screen bg-gradient-to-br from-indigo-500 to-indigo-700">
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white">VocaHire Studio</h1>
          <p className="text-indigo-100 mt-2">Advanced interview training platform</p>
        </div>

        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b">
            <button className="w-1/2 py-4 text-center font-medium text-gray-700 bg-gray-100 focus:outline-none">
              Login
            </button>
            <button className="w-1/2 py-4 text-center font-medium text-indigo-600 bg-white focus:outline-none">
              Sign Up
            </button>
          </div>

          {/* Login Form */}
          <div className="p-6">
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">Email address</label>
              <input type="email" className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" placeholder="Enter your email" />
            </div>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input type="password" className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" placeholder="Enter your password" />
            </div>
            <button className="w-full py-2 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700">
              Sign in
            </button>

            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">Or continue with</span>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button onClick={() => onSocialLogin('google')} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">
                  Google
                </button>
                <button onClick={() => onSocialLogin('linkedin')} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">
                  LinkedIn
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center mt-4">
          <p className="text-sm text-indigo-100">&copy; 2025 VocaHire. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;