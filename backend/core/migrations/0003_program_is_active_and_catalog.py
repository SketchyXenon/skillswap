from django.db import migrations, models


PROGRAMS = [
    ('BSIT', 'Information Technology'),
    ('BSMX', 'Mecatronics'),
    ('BIT-COMPUTER', 'Computer'),
    ('BIT-ELECTRONICS', 'Electronics'),
    ('BIT-ELECTRICAL', 'Electrical'),
    ('BIT-DRAFTING', 'Drafting'),
]


def activate_registration_programs(apps, schema_editor):
    Program = apps.get_model('core', 'Program')
    database = schema_editor.connection.alias
    Program.objects.using(database).all().update(is_active=False)
    for code, name in PROGRAMS:
        Program.objects.using(database).update_or_create(
            code=code,
            defaults={'name': name, 'is_active': True},
        )


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0002_alter_achievement_threshold_alter_review_comment_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='program',
            name='is_active',
            field=models.BooleanField(default=True),
        ),
        migrations.RunPython(activate_registration_programs, migrations.RunPython.noop),
    ]
