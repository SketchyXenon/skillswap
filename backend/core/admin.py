from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (Achievement, Program, Recommendation, Review, Skill,
                     SkillNeed, SkillOffer, Streak, SwapRequest, SwapSession,
                     User, UserAchievement)

admin.site.register(Program)
admin.site.register(Skill)
admin.site.register(SkillNeed)
admin.site.register(SkillOffer)
admin.site.register(SwapRequest)
admin.site.register(SwapSession)
admin.site.register(Review)
admin.site.register(Recommendation)
admin.site.register(Achievement)
admin.site.register(UserAchievement)
admin.site.register(Streak)


@admin.register(User)
class SkillSwapUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'student_id', 'staff_id', 'role', 'program')
    fieldsets = UserAdmin.fieldsets + (
        ('SkillSwap', {'fields': ('student_id', 'staff_id', 'role', 'program', 'year_level', 'bio')}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('SkillSwap', {'fields': ('email', 'student_id', 'staff_id', 'role', 'program')}),
    )
