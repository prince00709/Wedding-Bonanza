<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AdminResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $resetUrl,
        public string $plainToken,
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Reset your Wedding Bonanza studio password')
            ->greeting('Hello '.$notifiable->name.',')
            ->line('We received a request to reset the password for your admin studio account.')
            ->action('Reset Password', $this->resetUrl)
            ->line('This link expires in 60 minutes.')
            ->line('If you did not request a reset, you can ignore this email.');
    }
}
