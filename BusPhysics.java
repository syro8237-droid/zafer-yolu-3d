/** Otobüs fiziği: 4 tekerlek yüksekliği → gövde yüksekliği, eğim (pitch) ve yalpa (roll). Yol dışında sürtünme artar. */
public class BusPhysics {
    public interface Ground { double heightAt(double x, double z); boolean onRoad(double x, double z); }

    public double x, z, heading, speed, steer, y, pitch, roll;
    static final double WHEELBASE = 7.4, TRACK = 2.4, MAX_SPEED = 28;
    private final Ground ground;

    public BusPhysics(Ground g, double x, double z, double heading) {
        this.ground = g; this.x = x; this.z = z; this.heading = heading;
    }

    public void update(double dt, double throttle, double brake, double steerInput) {
        double drag = ground.onRoad(x, z) ? 0.25 : 2.5;           // çimde yavaşla
        speed += (throttle * 3.2 - brake * 8 - drag * Math.signum(speed) - speed * 0.02) * dt;
        speed = Math.max(-6, Math.min(MAX_SPEED, speed));
        steer += (steerInput * 0.45 - steer) * Math.min(1, dt * 4);
        heading += speed * Math.tan(steer) / WHEELBASE * dt;
        x += Math.sin(heading) * speed * dt;
        z += Math.cos(heading) * speed * dt;

        double[] fl = wheel(3.8,  TRACK/2), fr = wheel(3.8, -TRACK/2);
        double[] rl = wheel(-3.6, TRACK/2), rr = wheel(-3.6, -TRACK/2);
        double front = (fl[0] + fr[0]) / 2, rear = (rl[0] + rr[0]) / 2;
        double left = (fl[0] + rl[0]) / 2, right = (fr[0] + rr[0]) / 2;
        y = (front + rear) / 2;                                   // gövde zemine oturur
        pitch = Math.atan2(front - rear, WHEELBASE);
        roll = Math.atan2(left - right, TRACK);
    }

    private double[] wheel(double fwd, double side) {
        double wx = x + Math.sin(heading) * fwd + Math.cos(heading) * side;
        double wz = z + Math.cos(heading) * fwd - Math.sin(heading) * side;
        return new double[]{ ground.heightAt(wx, wz) };
    }
}
