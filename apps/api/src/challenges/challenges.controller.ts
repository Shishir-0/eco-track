import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ChallengesService } from './challenges.service';
import {
  CreateChallengeDto,
  RecordChallengeProgressDto,
  UpdateChallengeDto,
} from './dto/challenges.dto';

@ApiTags('Challenges & Leaderboards')
@ApiBearerAuth()
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challengesService: ChallengesService) {}

  @Get()
  @ApiOperation({ summary: 'List challenges available to the user' })
  list(@CurrentUser() user: RequestUser) {
    return this.challengesService.listChallenges(user);
  }

  @Get('my')
  @ApiOperation({ summary: 'List challenges joined by the current user' })
  my(@CurrentUser() user: RequestUser) {
    return this.challengesService.myChallenges(user.id);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Get individual, department, and institution leaderboards' })
  leaderboard(@CurrentUser() user: RequestUser) {
    return this.challengesService.getLeaderboards(user);
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Join an active challenge' })
  join(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.challengesService.joinChallenge(user, id);
  }

  @Post(':id/progress')
  @ApiOperation({ summary: 'Record verified challenge progress' })
  progress(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: RecordChallengeProgressDto,
  ) {
    return this.challengesService.recordProgress(user, id, dto);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a sustainability challenge' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateChallengeDto) {
    return this.challengesService.createChallenge(user, dto);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update challenge details or lifecycle status' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateChallengeDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.challengesService.updateChallenge(id, dto, user);
  }
}
