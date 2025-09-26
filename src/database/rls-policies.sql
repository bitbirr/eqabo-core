-- Row Level Security (RLS) Policies for eQabo.com
-- Comprehensive security policies to protect user data and ensure proper access control

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE telegram_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- Create helper functions for RLS policies
CREATE OR REPLACE FUNCTION auth.user_id() RETURNS UUID AS $$
  SELECT COALESCE(
    current_setting('request.jwt.claims', true)::json->>'sub',
    current_setting('request.user_id', true)
  )::UUID;
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION auth.user_role() RETURNS TEXT AS $$
  SELECT COALESCE(
    current_setting('request.jwt.claims', true)::json->>'role',
    current_setting('request.user_role', true)
  );
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION auth.is_admin() RETURNS BOOLEAN AS $$
  SELECT auth.user_role() = 'admin';
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION auth.is_owner() RETURNS BOOLEAN AS $$
  SELECT auth.user_role() IN ('admin', 'owner');
$$ LANGUAGE SQL STABLE;

-- Users table policies
CREATE POLICY "Users can view their own profile" ON users
  FOR SELECT USING (id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can update their own profile" ON users
  FOR UPDATE USING (id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Admins can view all users" ON users
  FOR SELECT USING (auth.is_admin());

CREATE POLICY "Admins can insert users" ON users
  FOR INSERT WITH CHECK (auth.is_admin());

CREATE POLICY "Admins can delete users" ON users
  FOR DELETE USING (auth.is_admin());

-- User sessions policies
CREATE POLICY "Users can view their own sessions" ON user_sessions
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can insert their own sessions" ON user_sessions
  FOR INSERT WITH CHECK (user_id = auth.user_id());

CREATE POLICY "Users can update their own sessions" ON user_sessions
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own sessions" ON user_sessions
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- Properties table policies
CREATE POLICY "Anyone can view active properties" ON properties
  FOR SELECT USING (status = 'active' OR owner_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Owners can view their own properties" ON properties
  FOR SELECT USING (owner_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Owners can insert properties" ON properties
  FOR INSERT WITH CHECK (owner_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Owners can update their own properties" ON properties
  FOR UPDATE USING (owner_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Owners can delete their own properties" ON properties
  FOR DELETE USING (owner_id = auth.user_id() OR auth.is_admin());

-- Bookings table policies
CREATE POLICY "Users can view their own bookings" ON bookings
  FOR SELECT USING (
    user_id = auth.user_id() OR 
    EXISTS (SELECT 1 FROM properties WHERE properties.id = bookings.property_id AND properties.owner_id = auth.user_id()) OR
    auth.is_admin()
  );

CREATE POLICY "Users can create bookings" ON bookings
  FOR INSERT WITH CHECK (user_id = auth.user_id());

CREATE POLICY "Users can update their own bookings" ON bookings
  FOR UPDATE USING (
    user_id = auth.user_id() OR 
    EXISTS (SELECT 1 FROM properties WHERE properties.id = bookings.property_id AND properties.owner_id = auth.user_id()) OR
    auth.is_admin()
  );

CREATE POLICY "Property owners can update bookings for their properties" ON bookings
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM properties WHERE properties.id = bookings.property_id AND properties.owner_id = auth.user_id()) OR
    auth.is_admin()
  );

-- Payments table policies
CREATE POLICY "Users can view their own payments" ON payments
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can create payments" ON payments
  FOR INSERT WITH CHECK (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Admins can update payments" ON payments
  FOR UPDATE USING (auth.is_admin());

-- Reviews table policies
CREATE POLICY "Anyone can view reviews" ON reviews
  FOR SELECT USING (true);

CREATE POLICY "Users can create reviews for their bookings" ON reviews
  FOR INSERT WITH CHECK (
    user_id = auth.user_id() AND
    EXISTS (
      SELECT 1 FROM bookings 
      WHERE bookings.id = reviews.booking_id 
      AND bookings.user_id = auth.user_id()
      AND bookings.status = 'completed'
    )
  );

CREATE POLICY "Users can update their own reviews" ON reviews
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Property owners can respond to reviews" ON reviews
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM properties WHERE properties.id = reviews.property_id AND properties.owner_id = auth.user_id()) OR
    auth.is_admin()
  );

-- Notifications table policies
CREATE POLICY "Users can view their own notifications" ON notifications
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "System can create notifications" ON notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" ON notifications
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own notifications" ON notifications
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- AI conversations table policies
CREATE POLICY "Users can view their own conversations" ON ai_conversations
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can create conversations" ON ai_conversations
  FOR INSERT WITH CHECK (user_id = auth.user_id() OR user_id IS NULL);

CREATE POLICY "Users can update their own conversations" ON ai_conversations
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own conversations" ON ai_conversations
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- Uploads table policies
CREATE POLICY "Users can view public uploads" ON uploads
  FOR SELECT USING (is_public = true OR user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can create uploads" ON uploads
  FOR INSERT WITH CHECK (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can update their own uploads" ON uploads
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own uploads" ON uploads
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- System logs table policies
CREATE POLICY "Admins can view all system logs" ON system_logs
  FOR SELECT USING (auth.is_admin());

CREATE POLICY "System can create logs" ON system_logs
  FOR INSERT WITH CHECK (true);

-- Telegram users table policies
CREATE POLICY "Users can view their own telegram data" ON telegram_users
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can create telegram data" ON telegram_users
  FOR INSERT WITH CHECK (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can update their own telegram data" ON telegram_users
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own telegram data" ON telegram_users
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- API keys table policies
CREATE POLICY "Users can view their own API keys" ON api_keys
  FOR SELECT USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can create API keys" ON api_keys
  FOR INSERT WITH CHECK (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can update their own API keys" ON api_keys
  FOR UPDATE USING (user_id = auth.user_id() OR auth.is_admin());

CREATE POLICY "Users can delete their own API keys" ON api_keys
  FOR DELETE USING (user_id = auth.user_id() OR auth.is_admin());

-- Create security definer functions for admin operations
CREATE OR REPLACE FUNCTION admin_create_user(
  p_email TEXT,
  p_password_hash TEXT,
  p_first_name TEXT,
  p_last_name TEXT,
  p_role user_role DEFAULT 'user'
) RETURNS UUID
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_user_id UUID;
BEGIN
  -- Only admins can create users through this function
  IF NOT auth.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required';
  END IF;

  INSERT INTO users (email, password_hash, first_name, last_name, role)
  VALUES (p_email, p_password_hash, p_first_name, p_last_name, p_role)
  RETURNING id INTO new_user_id;

  RETURN new_user_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION admin_update_user_status(
  p_user_id UUID,
  p_status user_status
) RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only admins can update user status
  IF NOT auth.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required';
  END IF;

  UPDATE users 
  SET status = p_status, updated_at = NOW()
  WHERE id = p_user_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION get_user_properties(p_user_id UUID DEFAULT NULL)
RETURNS TABLE (
  id UUID,
  title VARCHAR(255),
  description TEXT,
  property_type VARCHAR(50),
  price DECIMAL(12,2),
  status property_status,
  created_at TIMESTAMP WITH TIME ZONE
)
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If no user_id provided, use current user
  IF p_user_id IS NULL THEN
    p_user_id := auth.user_id();
  END IF;

  -- Admins can view any user's properties, owners can only view their own
  IF NOT (auth.is_admin() OR p_user_id = auth.user_id()) THEN
    RAISE EXCEPTION 'Access denied: Cannot view other users properties';
  END IF;

  RETURN QUERY
  SELECT p.id, p.title, p.description, p.property_type, p.price, p.status, p.created_at
  FROM properties p
  WHERE p.owner_id = p_user_id
  ORDER BY p.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- Create function to safely get user statistics
CREATE OR REPLACE FUNCTION get_user_stats(p_user_id UUID DEFAULT NULL)
RETURNS JSON
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
  target_user_id UUID;
BEGIN
  -- If no user_id provided, use current user
  target_user_id := COALESCE(p_user_id, auth.user_id());

  -- Users can only view their own stats, admins can view any user's stats
  IF NOT (auth.is_admin() OR target_user_id = auth.user_id()) THEN
    RAISE EXCEPTION 'Access denied: Cannot view other users statistics';
  END IF;

  SELECT json_build_object(
    'properties_count', (SELECT COUNT(*) FROM properties WHERE owner_id = target_user_id),
    'bookings_count', (SELECT COUNT(*) FROM bookings WHERE user_id = target_user_id),
    'reviews_count', (SELECT COUNT(*) FROM reviews WHERE user_id = target_user_id),
    'total_earnings', (
      SELECT COALESCE(SUM(p.net_amount), 0) 
      FROM payments p 
      JOIN bookings b ON p.booking_id = b.id 
      JOIN properties pr ON b.property_id = pr.id 
      WHERE pr.owner_id = target_user_id AND p.status = 'completed'
    ),
    'average_rating', (
      SELECT COALESCE(AVG(r.rating), 0) 
      FROM reviews r 
      JOIN properties pr ON r.property_id = pr.id 
      WHERE pr.owner_id = target_user_id
    )
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Create indexes for RLS performance
CREATE INDEX idx_users_id_role ON users(id, role);
CREATE INDEX idx_properties_owner_id_status ON properties(owner_id, status);
CREATE INDEX idx_bookings_user_id_property_id ON bookings(user_id, property_id);
CREATE INDEX idx_payments_user_id_status ON payments(user_id, status);
CREATE INDEX idx_reviews_user_id_property_id ON reviews(user_id, property_id);
CREATE INDEX idx_notifications_user_id_read ON notifications(user_id, read);
CREATE INDEX idx_ai_conversations_user_id_active ON ai_conversations(user_id, is_active);
CREATE INDEX idx_uploads_user_id_public ON uploads(user_id, is_public);
CREATE INDEX idx_telegram_users_user_id_active ON telegram_users(user_id, is_active);
CREATE INDEX idx_api_keys_user_id_active ON api_keys(user_id, is_active);