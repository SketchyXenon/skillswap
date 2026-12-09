from django.db import migrations, models
import django.db.models.deletion
from django.conf import settings


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AIRequestLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("feature", models.CharField(choices=[("description_draft", "Description Draft"), ("match_explanation", "Match Explanation"), ("session_plan", "Session Plan"), ("embedding", "Embedding")], max_length=30)),
                ("outcome", models.CharField(choices=[("success", "Success"), ("error", "Error"), ("unconfigured", "Unconfigured")], max_length=15)),
                ("model", models.CharField(blank=True, max_length=60)),
                ("prompt_tokens", models.PositiveIntegerField(null=True)),
                ("completion_tokens", models.PositiveIntegerField(null=True)),
                ("latency_ms", models.PositiveIntegerField(default=0)),
                ("error", models.CharField(blank=True, max_length=120)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("user", models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="ai_requests", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "db_table": "ai_request_logs",
                "ordering": ["-created_at"],
            },
        ),
    ]
