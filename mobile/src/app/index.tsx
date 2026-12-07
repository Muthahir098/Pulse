import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  SafeAreaView,
  StatusBar,
} from "react-native";

import API_BASE_URL from "../api";

export default function HomeScreen() {
  const [phone, setPhone] = useState("+910000000001");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [token, setToken] = useState("");

  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("10");

  const [callId, setCallId] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [chargedMinutes, setChargedMinutes] = useState(0);
  const [callEnded, setCallEnded] = useState(false);

  const [loading, setLoading] = useState(false);
  const [callLoading, setCallLoading] = useState(false);

  const heartbeatBusy = useRef(false);

  const requestOTP = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/auth/otp/request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "OTP request failed");
      }

      setOtpSent(true);
      Alert.alert("OTP Requested", `Development OTP: ${data.devOnlyCode}`);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/auth/otp/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, code: otp }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Invalid OTP");
      }

      setToken(data.token);
      await loadWallet(data.token);
    } catch (error: any) {
      Alert.alert("Login Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadWallet = async (authToken: string) => {
    const response = await fetch(`${API_BASE_URL}/wallet`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load wallet");
    }

    setBalance(data.balance);
  };

  const topUpWallet = async () => {
    const value = Number(amount);

    if (!Number.isInteger(value) || value <= 0) {
      Alert.alert("Invalid Amount", "Enter a positive whole number.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/wallet/topups`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount: value }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Top-up failed");
      }

      setBalance(data.balance);
      Alert.alert("Success", "Wallet topped up successfully!");
    } catch (error: any) {
      Alert.alert("Top-up Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  const startCall = async () => {
    if (callLoading || callId !== null) return;

    try {
      setCallLoading(true);

      const response = await fetch(`${API_BASE_URL}/calls`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ listener_id: 1 }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to start call");
      }

      setCallId(data.call.id);
      setElapsedSeconds(0);
      setChargedMinutes(data.call.charged_minutes);
      setCallEnded(false);

      await loadWallet(token);
    } catch (error: any) {
      Alert.alert("Call Error", error.message);
    } finally {
      setCallLoading(false);
    }
  };

  const sendHeartbeat = async (id: number) => {
    if (heartbeatBusy.current) return;

    heartbeatBusy.current = true;

    try {
      const response = await fetch(
        `${API_BASE_URL}/calls/${id}/heartbeat`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Heartbeat failed");
      }

      setElapsedSeconds(data.elapsedSeconds);
      setChargedMinutes(data.chargedMinutes);
      setBalance(data.balance);

      if (data.status === "ended") {
        setCallId(null);
        setCallEnded(true);

        Alert.alert(
          "Call Ended",
          "Your wallet balance has reached zero."
        );
      }
    } catch (error: any) {
      Alert.alert("Connection Error", error.message);
    } finally {
      heartbeatBusy.current = false;
    }
  };

  useEffect(() => {
    if (callId === null) return;

    const timer = setInterval(() => {
      sendHeartbeat(callId);
    }, 15000);

    return () => clearInterval(timer);
  }, [callId, token]);

  const endCall = async () => {
    if (callId === null) return;

    try {
      setCallLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/calls/${callId}/end`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to end call");
      }

      setElapsedSeconds(data.elapsedSeconds);
      setChargedMinutes(data.chargedMinutes);
      setBalance(data.balance);
      setCallId(null);
      setCallEnded(true);

      Alert.alert("Call Ended", "Your call ended successfully.");
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setCallLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  // ACTIVE CALL SCREEN
  if (callId !== null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />

        <ScrollView contentContainerStyle={styles.callContainer}>
          <View style={styles.topBar}>
            <Text style={styles.logo}>pulse.</Text>
            <View style={styles.liveBadge}>
              <View style={styles.greenDot} />
              <Text style={styles.liveText}>LIVE CALL</Text>
            </View>
          </View>

          <Text style={styles.callHeading}>You're connected</Text>
          <Text style={styles.callSubheading}>
            Enjoy your conversation with Asha
          </Text>

          <View style={styles.callProfileCard}>
            <View style={styles.largeAvatar}>
              <Text style={styles.largeAvatarText}>A</Text>
            </View>

            <Text style={styles.listenerName}>Asha</Text>
            <Text style={styles.listenerDescription}>
              Pulse Listener
            </Text>

            <View style={styles.connectedBadge}>
              <View style={styles.greenDot} />
              <Text style={styles.connectedText}>Connected</Text>
            </View>

            <Text style={styles.timerLabel}>CALL DURATION</Text>
            <Text style={styles.timer}>
              {formatTime(elapsedSeconds)}
            </Text>

            <Text style={styles.serverNote}>
              Duration synced with server
            </Text>
          </View>

          <View style={styles.balanceCard}>
            <View>
              <Text style={styles.balanceLabel}>Remaining balance</Text>
              <Text style={styles.callBalance}>₹{balance}</Text>
            </View>
            <View style={styles.walletIcon}>
              <Text style={styles.walletIconText}>₹</Text>
            </View>
          </View>

          <View style={styles.rateInfo}>
            <Text style={styles.rateIcon}>ⓘ</Text>
            <Text style={styles.rateText}>
              ₹1 per started minute
            </Text>
          </View>

          <TouchableOpacity
            style={styles.endButton}
            onPress={endCall}
            disabled={callLoading}
            activeOpacity={0.85}
          >
            {callLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.endButtonText}>End Call</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.footerText}>
            Thank you for using Pulse
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // WALLET DASHBOARD
  if (token) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />

        <ScrollView
          contentContainerStyle={styles.dashboard}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <Text style={styles.logo}>pulse.</Text>
            <View style={styles.profileIcon}>
              <Text style={styles.profileIconText}>U</Text>
            </View>
          </View>

          <Text style={styles.welcomeText}>Hello there! 👋</Text>
          <Text style={styles.dashboardSubtitle}>
            Ready for a good conversation?
          </Text>

          <View style={styles.walletCard}>
            <View style={styles.walletTopRow}>
              <Text style={styles.walletCardLabel}>
                AVAILABLE BALANCE
              </Text>
              <View style={styles.walletSmallIcon}>
                <Text style={styles.walletSmallIconText}>₹</Text>
              </View>
            </View>

            <Text style={styles.walletAmount}>₹{balance}</Text>
            <Text style={styles.walletCurrency}>Indian Rupee · INR</Text>

            <View style={styles.walletDivider} />

            <Text style={styles.walletBottomText}>
              Your wallet, your conversations.
            </Text>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Add money</Text>
            <Text style={styles.sectionHint}>Quick top-up</Text>
          </View>

          <View style={styles.topUpCard}>
            <Text style={styles.inputLabel}>Enter amount (₹)</Text>

            <View style={styles.amountInputRow}>
              <Text style={styles.rupeeSymbol}>₹</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="Enter amount"
                placeholderTextColor="#A6A3B5"
              />
            </View>

            <View style={styles.quickAmounts}>
              {["10", "50", "100"].map((value) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.quickAmountButton,
                    amount === value && styles.quickAmountSelected,
                  ]}
                  onPress={() => setAmount(value)}
                >
                  <Text
                    style={[
                      styles.quickAmountText,
                      amount === value && styles.quickAmountTextSelected,
                    ]}
                  >
                    ₹{value}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={topUpWallet}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  + Add Money
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Your listener</Text>
            <Text style={styles.sectionHint}>Available now</Text>
          </View>

          <View style={styles.listenerDashboardCard}>
            <View style={styles.listenerRow}>
              <View style={styles.listenerAvatar}>
                <Text style={styles.listenerAvatarText}>A</Text>
              </View>

              <View style={styles.listenerDetails}>
                <Text style={styles.listenerName}>Asha</Text>
                <View style={styles.onlineRow}>
                  <View style={styles.greenDot} />
                  <Text style={styles.onlineText}>Ready to connect</Text>
                </View>
              </View>

              <View style={styles.availableBadge}>
                <Text style={styles.availableBadgeText}>ONLINE</Text>
              </View>
            </View>

            <View style={styles.listenerDivider} />

            <Text style={styles.listenerDescription}>
              Start a conversation with your listener.
            </Text>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                styles.startCallButton,
                (callLoading || loading) && styles.disabledButton,
              ]}
              onPress={startCall}
              disabled={callLoading || loading}
              activeOpacity={0.85}
            >
              {callLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  ☎  Start Call
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {callEnded && (
            <View style={styles.previousCallNotice}>
              <Text style={styles.previousCallText}>
                Previous call ended · {chargedMinutes} minutes charged
              </Text>
            </View>
          )}

          <Text style={styles.footerText}>
            Made with care · Pulse
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // LOGIN SCREEN
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.loginContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.loginBrand}>
          <View style={styles.brandIcon}>
            <Text style={styles.brandIconText}>P</Text>
          </View>
          <Text style={styles.logo}>pulse.</Text>
          <Text style={styles.loginTagline}>
            Every conversation matters.
          </Text>
        </View>

        <View style={styles.loginCard}>
          <Text style={styles.loginHeading}>
            {otpSent ? "Verify your number" : "Welcome to Pulse"}
          </Text>

          <Text style={styles.loginDescription}>
            {otpSent
              ? "Enter the verification code sent to your phone."
              : "Connect with people and make every moment count."}
          </Text>

          {!otpSent ? (
            <>
              <Text style={styles.inputLabel}>Phone number</Text>

              <TextInput
                style={styles.loginInput}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+91XXXXXXXXXX"
                placeholderTextColor="#A6A3B5"
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={requestOTP}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    Get OTP  →
                  </Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.inputLabel}>6-digit OTP</Text>

              <TextInput
                style={styles.loginInput}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="Enter OTP"
                placeholderTextColor="#A6A3B5"
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={verifyOTP}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    Verify & Login  →
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  setOtpSent(false);
                  setOtp("");
                }}
              >
                <Text style={styles.backButtonText}>
                  Change phone number
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.loginFeatures}>
          <Text style={styles.featureText}>
            ✓  Simple and secure login
          </Text>
          <Text style={styles.featureText}>
            ✓  Easy wallet management
          </Text>
          <Text style={styles.featureText}>
            ✓  Connect with your listener
          </Text>
        </View>

        <Text style={styles.footerText}>
          Made with care · Pulse
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F6FC",
  },

  // General
  logo: {
    fontSize: 30,
    fontWeight: "900",
    color: "#6246D9",
    letterSpacing: -1.5,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  footerText: {
    color: "#A09BAD",
    fontSize: 12,
    textAlign: "center",
    marginTop: 28,
    marginBottom: 15,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#32B77A",
    marginRight: 7,
  },

  // Login
  loginContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 35,
  },
  loginBrand: {
    alignItems: "center",
    marginBottom: 35,
  },
  brandIcon: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: "#6246D9",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    elevation: 8,
    shadowColor: "#6246D9",
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  brandIconText: {
    fontSize: 42,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  loginTagline: {
    color: "#89859A",
    fontSize: 14,
    marginTop: 8,
  },
  loginCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    padding: 25,
    elevation: 3,
    shadowColor: "#282044",
    shadowOpacity: 0.06,
    shadowRadius: 15,
  },
  loginHeading: {
    color: "#25213A",
    fontSize: 25,
    fontWeight: "800",
    marginBottom: 9,
  },
  loginDescription: {
    color: "#89859A",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 27,
  },
  inputLabel: {
    color: "#4E4961",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },
  loginInput: {
    backgroundColor: "#F8F7FC",
    borderWidth: 1,
    borderColor: "#EAE7F3",
    borderRadius: 14,
    paddingHorizontal: 17,
    paddingVertical: 16,
    fontSize: 17,
    color: "#28243D",
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: "#6246D9",
    paddingVertical: 17,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 55,
    elevation: 3,
    shadowColor: "#6246D9",
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  backButton: {
    alignItems: "center",
    marginTop: 20,
  },
  backButtonText: {
    color: "#6246D9",
    fontWeight: "700",
    fontSize: 14,
  },
  loginFeatures: {
    marginTop: 28,
    alignItems: "center",
    gap: 12,
  },
  featureText: {
    color: "#777287",
    fontSize: 13,
  },

  // Dashboard
  dashboard: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
  },
  profileIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: "#EAE5FC",
    justifyContent: "center",
    alignItems: "center",
  },
  profileIconText: {
    color: "#6246D9",
    fontWeight: "800",
    fontSize: 17,
  },
  welcomeText: {
    color: "#25213A",
    fontSize: 25,
    fontWeight: "800",
  },
  dashboardSubtitle: {
    color: "#8D899D",
    fontSize: 14,
    marginTop: 6,
    marginBottom: 23,
  },
  walletCard: {
    backgroundColor: "#6246D9",
    borderRadius: 24,
    padding: 23,
    marginBottom: 30,
    elevation: 7,
    shadowColor: "#6246D9",
    shadowOpacity: 0.25,
    shadowRadius: 13,
  },
  walletTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  walletCardLabel: {
    color: "#E4DFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  walletSmallIcon: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: "#806BE3",
    justifyContent: "center",
    alignItems: "center",
  },
  walletSmallIconText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  walletAmount: {
    color: "#FFFFFF",
    fontSize: 39,
    fontWeight: "900",
    marginTop: 12,
  },
  walletCurrency: {
    color: "#DED8FF",
    fontSize: 12,
    marginTop: 3,
  },
  walletDivider: {
    height: 1,
    backgroundColor: "#8875E6",
    marginVertical: 18,
  },
  walletBottomText: {
    color: "#E8E3FF",
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 19,
    color: "#29253D",
    fontWeight: "800",
  },
  sectionHint: {
    color: "#928DA3",
    fontSize: 12,
  },
  topUpCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 21,
    padding: 19,
    marginBottom: 29,
  },
  amountInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EAE7F3",
    borderRadius: 13,
    paddingHorizontal: 14,
    backgroundColor: "#FAF9FD",
  },
  rupeeSymbol: {
    fontSize: 20,
    fontWeight: "800",
    color: "#6246D9",
  },
  amountInput: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    color: "#29253D",
    fontSize: 18,
    fontWeight: "700",
  },
  quickAmounts: {
    flexDirection: "row",
    gap: 10,
    marginTop: 13,
    marginBottom: 17,
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#E9E5F4",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  quickAmountSelected: {
    backgroundColor: "#F0ECFF",
    borderColor: "#6246D9",
  },
  quickAmountText: {
    color: "#69647A",
    fontWeight: "700",
  },
  quickAmountTextSelected: {
    color: "#6246D9",
  },
  listenerDashboardCard: {
    backgroundColor: "#FFFFFF",
    padding: 19,
    borderRadius: 21,
  },
  listenerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  listenerAvatar: {
    width: 57,
    height: 57,
    borderRadius: 19,
    backgroundColor: "#EAE5FC",
    justifyContent: "center",
    alignItems: "center",
  },
  listenerAvatarText: {
    color: "#6246D9",
    fontSize: 28,
    fontWeight: "900",
  },
  listenerDetails: {
    flex: 1,
    marginLeft: 13,
  },
  listenerName: {
    color: "#29253D",
    fontSize: 19,
    fontWeight: "800",
  },
  onlineRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  onlineText: {
    color: "#32A875",
    fontSize: 12,
    fontWeight: "600",
  },
  availableBadge: {
    backgroundColor: "#E7F8EF",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  availableBadgeText: {
    color: "#269B68",
    fontSize: 10,
    fontWeight: "900",
  },
  listenerDivider: {
    height: 1,
    backgroundColor: "#F0EEF5",
    marginVertical: 17,
  },
  listenerDescription: {
    color: "#89859A",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  startCallButton: {
    marginTop: 18,
  },
  disabledButton: {
    opacity: 0.6,
  },
  previousCallNotice: {
    marginTop: 18,
    backgroundColor: "#EEEAFB",
    padding: 13,
    borderRadius: 12,
  },
  previousCallText: {
    color: "#6246D9",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
  },

  // Active call
  callContainer: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E5F8EF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  liveText: {
    color: "#249966",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  callHeading: {
    color: "#29253D",
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 20,
  },
  callSubheading: {
    color: "#918CA1",
    textAlign: "center",
    fontSize: 13,
    marginTop: 7,
  },
  callProfileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    alignItems: "center",
    padding: 25,
    marginTop: 28,
    elevation: 3,
    shadowColor: "#282044",
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  largeAvatar: {
    width: 112,
    height: 112,
    borderRadius: 38,
    backgroundColor: "#EAE5FC",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 5,
    borderColor: "#F5F2FF",
  },
  largeAvatarText: {
    color: "#6246D9",
    fontSize: 53,
    fontWeight: "900",
  },
  
  connectedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAF8F0",
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 7,
    marginTop: 14,
  },
  connectedText: {
    color: "#269B68",
    fontSize: 12,
    fontWeight: "700",
  },
  timerLabel: {
    color: "#9994A8",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginTop: 30,
  },
  timer: {
    color: "#6246D9",
    fontSize: 52,
    fontWeight: "900",
    marginTop: 5,
    fontVariant: ["tabular-nums"],
  },
  serverNote: {
    color: "#A5A0B1",
    fontSize: 11,
    marginTop: 4,
  },
  balanceCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    padding: 20,
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  balanceLabel: {
    color: "#8E899E",
    fontSize: 12,
    fontWeight: "600",
  },
  callBalance: {
    color: "#29253D",
    fontSize: 29,
    fontWeight: "900",
    marginTop: 5,
  },
  walletIcon: {
    width: 49,
    height: 49,
    borderRadius: 16,
    backgroundColor: "#EEEAFE",
    justifyContent: "center",
    alignItems: "center",
  },
  walletIconText: {
    color: "#6246D9",
    fontSize: 26,
    fontWeight: "900",
  },
  rateInfo: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 17,
  },
  rateIcon: {
    color: "#928CA3",
    fontSize: 15,
    marginRight: 7,
  },
  rateText: {
    color: "#928CA3",
    fontSize: 12,
  },
  endButton: {
    backgroundColor: "#E94D60",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    marginTop: 25,
    elevation: 4,
    shadowColor: "#E94D60",
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  endButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
  },
});