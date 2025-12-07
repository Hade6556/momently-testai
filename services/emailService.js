const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        // Initialize transporter (using Gmail as example - you can use any SMTP service)
        // For production, consider using SendGrid, Mailgun, or AWS SES
        this.transporter = null;
        this.initializeTransporter();
    }

    initializeTransporter() {
        // Only initialize if email credentials are provided
        if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
            this.transporter = nodemailer.createTransport({
                service: 'gmail', // or use SMTP settings for other providers
                auth: {
                    user: process.env.EMAIL_USER, // Your email
                    pass: process.env.EMAIL_PASSWORD // Your app password
                }
            });
            console.log('✅ Email service initialized');
        } else {
            console.warn('⚠️ Email credentials not found. Email service disabled.');
        }
    }

    async sendPaymentConfirmation(email, planId, sessionId) {
        if (!this.transporter) {
            console.warn('⚠️ Email service not configured. Skipping payment confirmation email.');
            return false;
        }

        const planNames = {
            '1': '1 Animated Memory',
            '5': '5 Animated Memories',
            '10': '10 Animated Memories'
        };

        const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

        const mailOptions = {
            from: `"Momently Photos" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: '🎉 Thank You for Your Purchase!',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #333; margin-bottom: 20px;">Thank You for Your Purchase! 🎉</h2>
                    <p style="font-size: 16px; line-height: 1.6;">We're excited to help you create amazing animated memories!</p>
                    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #007bff;">
                        <p style="margin: 0 0 10px 0;"><strong>Order Details:</strong></p>
                        <p style="margin: 5px 0;">Plan: <strong>${planNames[planId] || 'Animated Memories'}</strong></p>
                        <p style="margin: 5px 0;">Order ID: <code>${sessionId}</code></p>
                    </div>
                    <p style="font-size: 16px; line-height: 1.6;">You can now upload your photos and start creating your animated videos!</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${baseUrl}/dashboard" 
                           style="display: inline-block; background: #007bff; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
                            Go to Dashboard →
                        </a>
                    </div>
                    <p style="color: #666; font-size: 14px; line-height: 1.6; margin-top: 30px;">
                        If you have any questions or need assistance, please don't hesitate to contact us at 
                        <a href="mailto:support@momently.photos" style="color: #007bff;">support@momently.photos</a>
                    </p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                    <p style="color: #999; font-size: 12px; text-align: center;">
                        © ${new Date().getFullYear()} Momently Photos. All rights reserved.
                    </p>
                </div>
            `
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`✅ Payment confirmation email sent to ${email}`);
            return true;
        } catch (error) {
            console.error('❌ Error sending payment confirmation email:', error);
            return false;
        }
    }

    async sendVideoReady(email, videoUrl, jobId) {
        if (!this.transporter) {
            console.warn('⚠️ Email service not configured. Skipping video ready email.');
            return false;
        }

        const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

        const mailOptions = {
            from: `"Momently Photos" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: '✨ Your Animated Video is Ready!',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #333; margin-bottom: 20px;">Your Video is Ready! 🎬✨</h2>
                    <p style="font-size: 16px; line-height: 1.6;">Great news! Your animated video has been generated and is ready to download.</p>
                    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #28a745;">
                        <p style="margin: 0 0 10px 0;"><strong>Video Details:</strong></p>
                        <p style="margin: 5px 0;">Job ID: <code>${jobId}</code></p>
                        <p style="margin: 5px 0;">Status: <strong style="color: #28a745;">Ready for Download</strong></p>
                    </div>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${videoUrl}" 
                           style="display: inline-block; background: #28a745; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; margin: 10px;">
                            📥 Download Your Video
                        </a>
                        <br>
                        <a href="${baseUrl}/dashboard" 
                           style="display: inline-block; background: #007bff; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; margin: 10px;">
                            View Dashboard →
                        </a>
                    </div>
                    <p style="color: #666; font-size: 14px; line-height: 1.6; margin-top: 30px;">
                        You can also view and download all your videos from your dashboard at any time.
                    </p>
                    <p style="color: #666; font-size: 14px; line-height: 1.6;">
                        If you have any questions or need assistance, please contact us at 
                        <a href="mailto:support@momently.photos" style="color: #007bff;">support@momently.photos</a>
                    </p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                    <p style="color: #999; font-size: 12px; text-align: center;">
                        © ${new Date().getFullYear()} Momently Photos. All rights reserved.
                    </p>
                </div>
            `
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`✅ Video ready email sent to ${email}`);
            return true;
        } catch (error) {
            console.error('❌ Error sending video ready email:', error);
            return false;
        }
    }
}

module.exports = new EmailService();

